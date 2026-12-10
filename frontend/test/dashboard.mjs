import assert from 'node:assert/strict'
import {existsSync,mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {chromium} from 'playwright-core'
import {verifyStreamingUI} from './streaming-ui.mjs'

const base=process.env.AURA_BASE || 'http://127.0.0.1:8000'
const screenshots=fileURLToPath(new URL('../../docs/screenshots/',import.meta.url))
const flags=new Set(process.argv.slice(2))
const executablePath=[process.env.BROWSER_EXE,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p))
if(!executablePath) throw Error('Set BROWSER_EXE to an installed Chromium-compatible browser.')
const browser=await chromium.launch({executablePath,headless:true,args:['--disable-background-networking']})
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce',acceptDownloads:true})
const external=[],errors=[]
await context.route('**/*',route=>{
  const target=new URL(route.request().url())
  if(/^https?:$/.test(target.protocol)&&target.origin!==base){external.push(target.href);return route.abort()}
  return route.continue()
})
const page=await context.newPage()
page.on('pageerror',e=>errors.push(e.message))
async function nav(name){
  await page.getByRole('button',{name:'Toggle navigation'}).click()
  await page.getByRole('dialog',{name:'Workspace menu'}).getByRole('button',{name,exact:true}).click()
  await page.getByRole('heading',{level:1,name:name==='Overview'?/local intelligence/i:name,exact:true}).waitFor()
}
async function snap(name){
  if(flags.has('--screenshots')){
    mkdirSync(screenshots,{recursive:true})
    await page.screenshot({path:join(screenshots,name+'.png'),animations:'disabled'})
  }
}
async function fits(){
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow on '+page.url())
}
try{
  await page.goto(base)
  await page.locator('.connection.online').waitFor()
  const toggle=page.getByRole('button',{name:'Toggle navigation'})
  await toggle.click()
  assert.equal(await page.locator('dialog button[aria-current="page"]').getAttribute('aria-label'),'Overview')
  await page.keyboard.press('Shift+Tab')
  assert.equal(await page.locator(':focus').getAttribute('aria-label'),'Settings')
  await page.keyboard.press('Tab')
  assert.equal(await page.locator(':focus').getAttribute('aria-label'),'Close navigation')
  await page.keyboard.press('Escape')
  assert.equal(await toggle.evaluate(el=>el===document.activeElement),true)
  await page.locator('.model-row').first().click()
  await page.locator('.model-extra code').waitFor()
  await page.locator('.model-row').first().click()
  await page.evaluate(()=>document.fonts.ready)
  await page.evaluate(()=>scrollTo(0,0))
  await snap('overview-desktop')
  const inventory=await (await context.request.get(base+'/api/overview')).json()
  const models=inventory.models.filter(m=>m.kind==='chat').sort((a,b)=>a.size_bytes-b.size_bytes)
  const picked=models.at(-1).name
  for(const [action,destination] of [['Playground','AI Playground'],['Benchmark','Benchmark Lab'],['Compare','Model Arena']]){
    if(action==='Compare'&&models.length<2)continue
    await page.getByRole('button',{name:'Chapter 3, Gallery'}).click()
    await page.getByLabel('Explore installed model').selectOption(picked)
    await page.getByRole('button',{name:action,exact:true}).click()
    await page.getByRole('heading',{level:1,name:destination,exact:true}).waitFor()
    if(action==='Playground'){
      assert.equal(await page.getByRole('combobox',{name:'Local model',exact:true}).inputValue(),picked)
      await page.getByRole('heading',{name:'Start a local conversation'}).waitFor()
    }else{
      await page.locator('.lab-model.chosen').first().waitFor()
      const selected=await page.locator('.lab-model.chosen .lab-model-name').allTextContents()
      assert.ok(selected.includes(picked))
      assert.equal(selected.length,action==='Compare'?2:1)
    }
    await nav('Overview')
  }
  const routes=[
    ['AI Playground','Generation'],['Benchmark Lab','Experiment configuration'],['Model Arena','Experiment configuration'],
    ['Temperature Lab','Experiment configuration'],['Reliability Center','Experiment configuration'],['Quantization Studio','Experiment configuration'],
    ['Document Intelligence','Local document library'],['Reports','Report archive'],['Settings','Inference defaults'],
  ]
  for(const [name,heading] of routes){
    await nav(name)
    await page.getByRole('heading',{name:heading,exact:true}).waitFor()
    await fits()
    if(name==='Temperature Lab'){
      await page.getByRole('heading',{name:'Variation by temperature'}).waitFor()
      await page.getByLabel('Temperature study prompt').selectOption({index:1})
    }
    if(name==='Reliability Center')await page.getByRole('heading',{name:'Validation and correction'}).waitFor()
    if(name==='Quantization Studio')await page.getByText('Pending matched variants',{exact:false}).first().waitFor()
    if(name==='Reports'){
      await page.getByLabel('Filter report type').selectOption('benchmark')
      await page.locator('.report-list button').first().click()
      await page.getByRole('heading',{name:'Model measurements'}).waitFor()
      await page.getByLabel('Chart metric').selectOption('latency_p95')
      const download=page.waitForEvent('download')
      await page.getByRole('link',{name:'CSV',exact:true}).click()
      assert.equal((await download).suggestedFilename(),'report.csv')
      await page.locator('.report-title').scrollIntoViewIfNeeded()
      await snap('benchmark-report')
    }
  }
  await page.getByLabel('Temperature',{exact:true}).focus()
  await page.keyboard.press('Tab')
  assert.equal(await page.locator(':focus').getAttribute('type'),'number')
  // A refresh failure must remain visible even with previously loaded settings.
  const temperatureBefore=await page.getByLabel('Temperature',{exact:true}).inputValue()
  const settingsFailure=route=>route.fulfill({status:503,json:{detail:'Settings temporarily unavailable'}})
  await page.route('**/api/settings',settingsFailure)
  await page.getByRole('button',{name:'Refresh local data'}).click()
  await page.getByRole('alert').filter({hasText:'Settings temporarily unavailable'}).waitFor()
  assert.equal(await page.getByLabel('Temperature',{exact:true}).inputValue(),temperatureBefore)
  await page.unroute('**/api/settings',settingsFailure)
  await page.getByRole('button',{name:'Refresh local data'}).click()
  await page.getByRole('alert').filter({hasText:'Settings temporarily unavailable'}).waitFor({state:'hidden'})
  for(const width of [768,390]){
    await page.setViewportSize({width,height:844})
    for(const name of ['Overview','AI Playground','Model Arena','Reports']){
      await nav(name)
      await fits()
      if(width===390&&name==='Overview')await snap('overview-mobile')
    }
  }
  if(flags.has('--live')){
    await page.setViewportSize({width:1440,height:1000})
    await nav('AI Playground')
    await page.getByRole('button',{name:'New',exact:true}).click()
    const select=page.getByRole('combobox',{name:'Local model',exact:true})
    await page.waitForFunction(()=>document.querySelector('.aw-inspector-body select')?.value)
    if((await select.locator('option').allTextContents()).includes('llama3.2:3b'))await select.selectOption('llama3.2:3b')
    for(const prompt of ['My favorite animal is the wombat. What is my favorite animal?','What animal did I mention in my previous message?']){
      await page.getByLabel('Message',{exact:true}).fill(prompt)
      await page.getByRole('button',{name:'Send',exact:true}).click()
      await page.getByRole('button',{name:'Regenerate response',exact:true}).waitFor({timeout:180000})
    }
    assert.match(await page.locator('article.message.assistant').last().innerText(),/wombat/i)
    await snap('playground')
    await nav('Benchmark Lab')
    await page.getByText('Advanced settings',{exact:true}).click()
    await page.getByLabel('Custom dataset',{exact:false}).fill('Return exactly the word amber.')
    await page.getByLabel('Output token limit').fill('16')
    await page.getByRole('button',{name:'Run experiment',exact:true}).click()
    await page.getByRole('heading',{name:'Experiment complete'}).waitFor({timeout:180000})
    await page.getByRole('button',{name:'Open saved report'}).click()
    await page.getByRole('heading',{name:'Benchmark results'}).waitFor()
  }
  await verifyStreamingUI(browser,base)
  assert.deepEqual(external,[],'External browser requests')
  assert.deepEqual(errors,[],'Runtime errors')
  console.log('Passed 10 desktop routes, report CSV export, local assets, controls, tablet/mobile navigation and viewport checks. No external requests or browser exceptions.'+(flags.has('--live')?' Two live chat turns and benchmark job passed.':''))
} finally{await browser.close()}

