/** Optional end-to-end checks against a running Aura dashboard and local report archive. */
import assert from 'node:assert/strict'
import {existsSync, mkdirSync, writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright-core'

const base=process.env.AURA_BASE || 'http://127.0.0.1:8000'
const executablePath=[process.env.BROWSER_EXE,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p))
if(!executablePath) throw Error('Set BROWSER_EXE to a local Chromium browser.')
const browser=await chromium.launch({executablePath,headless:true,args:['--disable-background-networking']})
const context=await browser.newContext({viewport:{width:1440,height:1000}})
const page=await context.newPage()
const errors=[], network=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==base)network.push(r.url())})
const out=fileURLToPath(new URL('../../docs/screenshots/',import.meta.url))
async function snap(name) {
  if(process.argv.includes('--screenshots')){mkdirSync(out,{recursive:true});await page.screenshot({path:out+name+'.png',animations:'disabled'})}
}
async function visit(hash) {
  await page.goto(base+'/#'+hash)
  await page.locator('.spatial-shell[data-route="'+hash+'"]:not([data-route-state="exiting"])').waitFor()
  await page.getByRole('heading',{name:'Experiment configuration',exact:true}).waitFor()
  await page.locator('.lab-model').first().waitFor()
  await page.evaluate(()=>document.fonts.ready)
}
async function launchAndCheck(kind,temp) {
  const max=page.getByLabel('Output token limit',{exact:true})
  await max.fill('32')
  const repetitions=kind==='temperature'?2:3
  await page.getByLabel('Repetitions',{exact:true}).fill(String(repetitions))
  await page.getByText('Advanced settings',{exact:true}).click()
  await page.getByLabel('Custom dataset',{exact:false}).fill('Aura UI verification '+kind+': list the names of twelve colors on separate lines.')
  const update=page.waitForResponse(r=>new URL(r.url()).pathname==='/api/jobs'&&r.request().method()==='POST')
  await page.getByRole('button',{name:'Run experiment',exact:true}).click()
  const response=await update
  assert.equal(response.status(),202)
  const {id}=await response.json()
  await page.getByRole('heading',{name:'Experiment progress'}).waitFor({timeout:12000})
  await page.getByRole('progressbar',{name:'Completed trials'}).waitFor()
  await page.getByRole('button',{name:'GPU',exact:true}).click()
  await page.getByRole('button',{name:'speed',exact:true}).click()
  const saveEvidence=kind==='benchmark'&&process.argv.includes('--benchmark-evidence')
  const folder=out+'aura4/workspace/'
  let progress
  if(saveEvidence){
    mkdirSync(folder,{recursive:true})
    await page.waitForFunction(()=>Number(document.querySelector('progress[aria-label="Completed trials"]')?.value)>0)
    const ring=page.getByRole('progressbar',{name:'Completed trials'})
    progress=await ring.evaluate(el=>({completed:el.value,total:el.max,status:document.querySelector('.research-workspace')?.dataset.phase}))
    assert.equal(progress.status,'running')
    await page.locator('.lab-active-grid').scrollIntoViewIfNeeded()
    await page.screenshot({path:folder+'benchmark-running.png'})
  }
  await page.getByRole('heading',{name:'Experiment complete'}).waitFor({timeout:150000})
  const job=await (await context.request.get(base+'/api/jobs/'+id)).json()
  assert.equal(job.status,'completed');assert.equal(job.completed,repetitions)
  const report=await (await context.request.get(base+'/api/reports/'+job.report_id)).json()
  assert.equal(report.kind,'benchmark')
  assert.equal(report.settings.temperature,temp)
  assert.equal(report.rows.length,repetitions)
  assert.ok(report.rows.every(r=>r.success&&r.temperature===temp&&r.tokens_per_second>0))
  await page.getByRole('button',{name:'Open saved report'}).waitFor()
  if(saveEvidence){
    await page.getByRole('button',{name:'Open saved report'}).click()
    await page.getByRole('heading',{name:'Model measurements'}).waitFor()
    await page.getByRole('heading',{name:'Benchmark results'}).scrollIntoViewIfNeeded()
    await page.screenshot({path:folder+'benchmark-results.png'})
    writeFileSync(folder+'benchmark.json',JSON.stringify({job:id,report:job.report_id,observed:progress,status:job.status,completed:job.completed,total:job.total,models:report.models,summary:report.summary},null,2))
  }
  console.log(kind,job.report_id,'trials',report.total,'temperature',temp,'measured tok/s',report.summary[0].tokens_per_second_mean)
}
try {
  await visit('model-arena')
  const roster=page.locator('.arena-roster input')
  assert.ok(await roster.count()>=2,'Installed inventory requires at least two chat models')
  const card=page.locator('.arena-roster .lab-model').nth(1)
  const name=await card.locator('.lab-model-name').innerText()
  await card.click()
  assert.equal(await page.locator('.arena-lineup strong').allTextContents().then(v=>v.includes(name)),false)
  await card.click()
  assert.equal(await page.locator('.arena-lineup strong').allTextContents().then(v=>v.includes(name)),true)
  await snap('aura-model-arena')
  await visit('temperature-lab')
  await page.getByRole('heading',{name:'Variation by temperature'}).waitFor()
  const slider=page.getByLabel('Inspect measured temperature')
  await slider.focus();await page.keyboard.press('End')
  assert.equal(await slider.getAttribute('aria-valuetext'),'1.0')
  assert.ok(await page.locator('.lab-trial-grid .lab-trial').count()>=2)
  await page.getByLabel('Temperature protocol').selectOption('point')
  const sampling=page.getByRole('slider',{name:/Sampling temperature/})
  await sampling.focus();await page.keyboard.press('Home')
  for(let i=0;i<7;i++)await page.keyboard.press('ArrowRight')
  assert.equal(await sampling.inputValue(),'0.7')
  if(process.argv.includes('--live'))await launchAndCheck('temperature',.7)
  await visit('reliability-center')
  await page.getByText('Validation log',{exact:false}).first().click()
  await page.locator('.validation-log[open] pre').first().waitFor()
  await visit('quantization-studio')
  await page.getByRole('heading',{name:'Weight footprint'}).waitFor()
  await page.getByText('Pending matched variants',{exact:false}).first().waitFor()
  if(process.argv.includes('--live')||process.argv.includes('--benchmark-evidence')){await visit('benchmark-lab');await launchAndCheck('benchmark',0)}
  assert.deepEqual(network,[]);assert.deepEqual(errors,[])
  console.log('Passed research controls, run evidence, model selection and local-only browser requests.')
}finally{await browser.close()}
