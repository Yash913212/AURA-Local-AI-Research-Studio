/**
 * Live browser and hardware evidence. Requires the local FastAPI and Ollama
 * services, an installed chat model and Chromium. Creates a new QA conversation.
 * Run from frontend with: node test/aura4-inference.mjs [baseline|final]
 */
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { cpus, freemem, totalmem } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { chromium } from 'playwright-core'

const run = promisify(execFile)
const base = new URL(process.env.AURA_BASE || 'http://127.0.0.1:8000')
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname), 'Use a loopback AURA origin.')
const label = process.argv[2] || 'final'
assert.ok(['baseline', 'final'].includes(label))
const out = fileURLToPath(new URL('../../docs/screenshots/aura4/inference/' + label + '/', import.meta.url))
mkdirSync(out, { recursive: true })
const executablePath = [
  process.env.BROWSER_EXE, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
].find(path => path && existsSync(path))
assert.ok(executablePath, 'Set BROWSER_EXE to your local Chromium executable.')
const round = (value, digits = 1) => Number(value.toFixed(digits))
const mib = bytes => round(bytes / 1048576, 2)
const gpu = async () => {
  try {
    const { stdout } = await run('nvidia-smi', [
      '--query-gpu=name,utilization.gpu,memory.used,memory.total',
      '--format=csv,noheader,nounits',
    ], { windowsHide: true, timeout: 4000 })
    const [name, load, used, total] = stdout.trim().split(/,\s*/)
    return { name, utilizationPercent: Number(load), usedMiB: Number(used), totalMiB: Number(total) }
  } catch { return null }
}
function cpuSnapshot() {
  return cpus().reduce((sum, cpu) => {
    sum.idle += cpu.times.idle
    sum.total += Object.values(cpu.times).reduce((a,b) => a + b, 0)
    return sum
  }, { idle: 0, total: 0 })
}

const browser = await chromium.launch({ executablePath, headless: true, args: ['--disable-background-networking'] })
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'no-preference', deviceScaleFactor: 1 })
await context.grantPermissions(['clipboard-read','clipboard-write'], {origin:base.origin})
const record = { capturedAt: new Date().toISOString(), build: label, url: base.origin,
  browser: browser.version(), cpu: cpus()[0].model, hostMemoryMiB: mib(totalmem()), externalRequests: [],
  console: [], pageErrors: [], requests: [], stages: {}, screenshots: {},
}
await context.route('**/*', route => {
  const url = new URL(route.request().url())
  if (['http:', 'https:'].includes(url.protocol) && url.origin !== base.origin) {
    record.externalRequests.push(url.origin)
    return route.abort()
  }
  return route.continue()
})
const page = await context.newPage()
page.on('console', m => { if (['warning', 'error'].includes(m.type())) record.console.push({ level: m.type(), message: m.text() }) })
page.on('pageerror', e => record.pageErrors.push(e.message))
page.on('response', r => {
  const path = new URL(r.url()).pathname
  if (path.endsWith('/generate') || path.endsWith('/stop')) record.requests.push({ endpoint: path.split('/').at(-1), status: r.status(), at: new Date().toISOString() })
})
const phaseSelector = '[data-testid="neural-core"], .aw-core-stage [data-phase], .aw-playground[data-phase], html[data-phase]'
await page.addInitScript(selector => {
  window.qaPhases = []
  const read = () => {
    const phase = document.querySelector(selector)?.getAttribute('data-phase')
    if (phase && phase !== window.qaPhases.at(-1)?.phase) window.qaPhases.push({ phase, ms: Math.round(performance.now()) })
  }
  new MutationObserver(read).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-phase'], childList: true })
  window.qaGraphics = { frames: 0, calls: 0, pointVertices: 0, renderer: null }
  const proto = window.WebGL2RenderingContext?.prototype
  let lastFrame = -1
  // Count the first draw in each browser frame on a visible Playground WebGL canvas.
  if (proto) for (const method of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
    const original = proto[method]
    proto[method] = function(...args) {
      if (this.canvas.closest('.aw-core-stage')) {
        const sample = window.qaGraphics
        sample.calls++
        if (args[0] === this.POINTS) {
          const count = method.startsWith('drawArrays') ? args[2] : args[1]
          sample.pointVertices += count * (method.endsWith('Instanced') ? args.at(-1) : 1)
        }
        const stamp = document.timeline.currentTime
        if (lastFrame !== stamp) { sample.frames++; lastFrame = stamp }
        if (!sample.renderer) {
          const details = this.getExtension('WEBGL_debug_renderer_info')
          sample.renderer = this.getParameter(details?.UNMASKED_RENDERER_WEBGL || this.RENDERER)
        }
      }
      return original.apply(this,args)
    }
  }
}, phaseSelector)
const cdp = await context.newCDPSession(page)
await cdp.send('Performance.enable')
async function heap() {
  const { metrics } = await cdp.send('Performance.getMetrics')
  return mib(metrics.find(m => m.name === 'JSHeapUsedSize').value)
}
async function sample(phase, durationMs = 2200) {
  const before = cpuSnapshot(), heapBefore = await heap()
  const hostRamUsedBeforeMiB = mib(totalmem() - freemem())
  const graphics = page.evaluate(({ durationMs, selector }) => new Promise(resolve => {
    const phases = new Set()
    const quality = new Set()
    const intervals = []
    const initial = { ...window.qaGraphics }
    let previous, start
    function tick(now) {
      start ??= now
      if (previous !== undefined) intervals.push(now-previous)
      previous = now
      phases.add(document.querySelector(selector)?.getAttribute('data-phase') || 'unavailable')
      quality.add(document.documentElement.dataset.quality || document.documentElement.dataset.visualMode || 'unavailable')
      if (now-start < durationMs) { requestAnimationFrame(tick); return }
      const elapsed = now-start
      const draws = window.qaGraphics.calls-initial.calls
      const frames = window.qaGraphics.frames-initial.frames
      const pointVerticesPerFrame = frames ? Math.round((window.qaGraphics.pointVertices-initial.pointVertices)/frames) : null
      const sorted = [...intervals].sort((a,b) => a-b)
      resolve({ phases:[...phases], quality:[...quality], elapsedMs:Math.round(elapsed), browserFrames:intervals.length,
        browserFps: Number((1000*intervals.length/elapsed).toFixed(1)), p95FrameMs:Number(sorted[Math.ceil(sorted.length*.95)-1].toFixed(1)),
        coreDraws:draws, coreFrames:frames, corePointVerticesPerFrame:pointVerticesPerFrame, coreRenderHz:Number((1000*frames/elapsed).toFixed(1)),
        canvasSizes:[...document.querySelectorAll('.aw-core-stage canvas')].map(c=>[c.width,c.height]), renderer:window.qaGraphics.renderer })
    }
    requestAnimationFrame(tick)
  }), { durationMs, selector: phaseSelector })
  const gpuSamples = []
  const sampling = (async () => {
    const started = Date.now()
    do { gpuSamples.push(await gpu()); await new Promise(r => setTimeout(r, 370)) } while (Date.now()-started < durationMs-200)
  })()
  const [timing] = await Promise.all([graphics,sampling])
  const after = cpuSnapshot()
  record.stages[phase] = { ...timing, cpuPercent: round(100*(1-(after.idle-before.idle)/(after.total-before.total))),
    heapBeforeMiB:heapBefore, heapAfterMiB:await heap(), hostRamUsedBeforeMiB,
    hostRamUsedAfterMiB:mib(totalmem()-freemem()), gpuSamples }
}
async function snap(name) {
  // Mask previous conversation titles, which are unrelated to this test.
  await page.screenshot({path:join(out,name+'.png'),mask:[page.locator('.aw-history-scroll')],maskColor:'#0b1019'})
  record.screenshots[name] = { phase: await page.locator(phaseSelector).first().getAttribute('data-phase'),
    core: await page.locator('.aw-core-stage').count() > 0 }
}
async function waitPhase(phase, timeout = 30000) {
  await page.waitForFunction(({ selector, phase }) => document.querySelector(selector)?.getAttribute('data-phase') === phase,
    { selector: phaseSelector, phase }, { timeout, polling: 'raf' })
}
let conversationId
try {
  await page.goto(base.origin + '/#ai-playground')
  const message = page.getByLabel('Message', { exact:true })
  await message.waitFor({timeout:60000})
  await page.getByLabel('Local model').selectOption('llama3.2:1b',{timeout:30000})
  const newResponse = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/conversations') && r.request().method() === 'POST')
  await page.getByRole('button',{name:'New',exact:true}).click()
  conversationId = (await (await newResponse).json()).id
  await page.getByRole('button',{name:'Advanced controls'}).click()
  await page.getByLabel('Output token limit').fill('640')
  await page.getByRole('button',{name:'Advanced controls'}).click()
  await waitPhase('idle')
  await page.waitForTimeout(1500)
  record.title = await page.title()
  record.overlay = await page.locator('vite-error-overlay').count()
  record.model = await page.getByLabel('Local model').inputValue()
  await snap('idle')
  await sample('idle')
  await message.fill('For this local interface test, write a numbered list of 120 distinct descriptions of places to watch clouds. Write a full descriptive sentence of at least twelve words for every number.')
  await page.getByRole('button',{name:'Send',exact:true}).click()
  await waitPhase('generating',120000)
  await snap('generating')
  await sample('active')
  const stopResponse = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/stop') && r.request().method()==='POST')
  await page.getByRole('button',{name:'Stop',exact:true}).click()
  record.stop = await (await stopResponse).json()
  assert.equal(record.stop.stopped, true, 'The backend must confirm an active generation was stopped.')
  await waitPhase('idle',20000)
  await page.getByRole('button',{name:'Send',exact:true}).waitFor()
  await snap('stopped')
  await page.getByRole('button',{name:'Advanced controls'}).click()
  await page.getByLabel('Output token limit').fill('45')
  await page.getByRole('button',{name:'Advanced controls'}).click()
  await message.fill('For this local interface test, name three primary colors in one sentence.')
  await page.getByRole('button',{name:'Send',exact:true}).click()
  await waitPhase('completed',120000)
  await snap('completed')
  await page.getByRole('button',{name:'Regenerate response'}).waitFor({timeout:20000})
  await page.getByRole('button',{name:'Copy response'}).last().click()
  record.copyAcknowledged = await page.locator('.message.assistant button:has(svg.lucide-check)').count() > 0
  const getConversation = async () => (await context.request.get(new URL('/api/conversations/'+conversationId,base).href)).json()
  const saved = await getConversation()
  const answer = saved.messages.filter(m => m.role==='assistant').at(-1)
  record.completedMetrics = answer?.metrics
  record.clipboardMatched = await page.evaluate(async expected => (await navigator.clipboard.readText()) === expected, answer?.content)
  assert.ok(record.clipboardMatched, 'Copy should place the saved answer on the clipboard.')
  assert.ok(record.completedMetrics?.tokens_generated > 0)
  await page.getByRole('button',{name:'Regenerate response'}).click()
  await waitPhase('completed',120000)
  await page.getByRole('button',{name:'Regenerate response'}).waitFor()
  const regenerated = await getConversation()
  record.regeneratedMetrics = regenerated.messages.filter(m=>m.role==='assistant').at(-1)?.metrics
  assert.ok(record.regeneratedMetrics?.tokens_generated > 0)
  await waitPhase('idle')
  await sample('recovered')
  if (label === 'final') {
    // Both values are valid UI inputs but the prompt exceeds this context's budget.
    await page.getByRole('button',{name:'Advanced controls'}).click()
    await page.getByLabel('Context window').fill('512')
    await page.getByRole('button',{name:'Advanced controls'}).click()
    await message.fill('Cloud observations. '.repeat(40))
    await page.getByRole('button',{name:'Send',exact:true}).click()
    await waitPhase('error')
    await page.getByText(/prompt and system instructions exceed the context budget/i).first().waitFor()
    await snap('error')
    await waitPhase('idle')
    // Warm each lazy route before collecting retained-heap comparisons.
    async function visitSettingsAndReturn() {
      await page.evaluate(() => { location.hash = 'settings' })
      await page.getByRole('heading', { name: 'Settings', exact: true }).first().waitFor()
      await page.locator('.aw-core-stage').waitFor({ state: 'detached' })
      await page.evaluate(() => { location.hash = 'ai-playground' })
      await message.waitFor()
      await page.locator('.aw-core-stage canvas').waitFor()
      await page.waitForTimeout(450)
    }
    await visitSettingsAndReturn()
    record.retainedMemory = []
    for (let cycle = 0; cycle <= 5; cycle++) {
      if (cycle) await visitSettingsAndReturn()
      await cdp.send('HeapProfiler.collectGarbage')
      const counters = await cdp.send('Memory.getDOMCounters')
      record.retainedMemory.push({ cycle, jsHeapMiB: await heap(), ...counters })
    }
  }
  record.phases = await page.evaluate(()=>window.qaPhases)
  record.frameworkOverlays = await page.locator('vite-error-overlay').count()
  assert.deepEqual(record.pageErrors,[])
  assert.deepEqual(record.externalRequests,[])
  assert.equal(record.frameworkOverlays,0)
  assert.deepEqual(record.stages.active.phases,['generating'])
  assert.ok(record.phases.some(p=>p.phase==='thinking'))
  assert.ok(record.stages.idle.coreFrames>0, 'No actual idle WebGL frames rendered by the Playground.')
  record.result = 'pass'
} catch (e) {
  record.result = 'incomplete'
  record.failure = String(e)
  record.phases = await page.evaluate(()=>window.qaPhases).catch(()=>[])
  console.error(e)
  process.exitCode=1
} finally {
  if (conversationId && record.result==='incomplete') await context.request.post(new URL('/api/conversations/'+conversationId+'/stop',base).href).catch(()=>{})
  writeFileSync(join(out,'measurements.json'),JSON.stringify(record,null,2)+'\n')
  console.log(label,record.result,out,JSON.stringify(record.stages))
  await browser.close()
}
