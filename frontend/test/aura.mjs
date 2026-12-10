import assert from 'node:assert/strict'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import {chromium} from 'playwright-core'

const base=process.env.AURA_PREVIEW||'http://127.0.0.1:8000'
const out=process.env.AURA_CAPTURE_DIR||fileURLToPath(new URL('../../docs/screenshots/aura4/',import.meta.url))
const exe=[process.env.BROWSER_EXE,'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>p&&existsSync(p))
assert.ok(exe,'Set BROWSER_EXE to a Chromium browser')
mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:exe,headless:true,args:['--disable-background-networking']})
const ctx=await browser.newContext({viewport:{width:1366,height:820},deviceScaleFactor:1,reducedMotion:'no-preference'})
const page=await ctx.newPage()
const result={browser:browser.version(),base,frames:[],chapters:[],viewports:[],errors:[],warnings:[],external:[]}
ctx.on('request',req=>{const u=new URL(req.url());if(u.protocol.startsWith('http')&&u.origin!==new URL(base).origin)result.external.push(u.origin)})
page.on('pageerror',e=>result.errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')result.errors.push(m.text());if(m.type()==='warning')result.warnings.push(m.text())})
const shot=(name)=>page.screenshot({path:join(out,name+'.png')})
const stage=page.locator('.story-stage')
const heading=page.locator('.story-title')
const title=()=>heading.getAttribute('aria-label')
const chapterNames=['Atrium','Vault','Gallery','Observatory','Studio']
async function atChapter(index){
 await page.getByRole('button',{name:'Chapter '+(index+1)+', '+chapterNames[index]}).click()
 await page.waitForFunction(i=>document.querySelector('.story-stage').dataset.chapter===String(i),index)
 await page.waitForTimeout(800)
}
async function delta(first,second){
 return page.evaluate(async([a,b])=>{
   async function read(s){const bytes=Uint8Array.from(atob(s),c=>c.charCodeAt(0));const img=await createImageBitmap(new Blob([bytes],{type:'image/png'}))
     const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const g=c.getContext('2d');g.drawImage(img,0,0);img.close();return g.getImageData(0,0,c.width,c.height).data}
   const prev=await read(a),next=await read(b);let changed=0
   for(let i=0;i<prev.length;i+=4)if(Math.max(...[0,1,2].map(k=>Math.abs(prev[i+k]-next[i+k])))>=4)changed++
   return Math.round(10000*changed/(prev.length/4))/100
 },[first.toString('base64'),second.toString('base64')])
}
async function newVisit(){
 await page.goto(base);await stage.waitFor();await page.waitForFunction(()=>document.querySelector('.story-stage')?.dataset.intro==='false',null,{timeout:30000})
}
try{
 await page.goto(base)
 await page.getByRole('button',{name:'Skip intro'}).waitFor()
 await page.locator('.universe-stage canvas').first().waitFor({timeout:25000})
 await page.waitForFunction(()=>{
   const word=document.querySelector('.boot-name'), last=word?.lastElementChild
   return last&&getComputedStyle(last).visibility==='visible'&&Math.abs(last.getBoundingClientRect().top-word.getBoundingClientRect().top)<4
 },null,{timeout:15000})
 await shot('boot')
 await page.waitForFunction(()=>document.querySelector('.story-stage')?.dataset.intro==='false')
 assert.match(await page.title(),/Aura/i)
 assert.ok(await page.locator('[data-engine="webgl"][data-camera]').count(),'WebGL required for animation evidence')
 await page.waitForTimeout(900)
 const region={x:690,y:155,width:575,height:490}
 const start=Date.now()
 for(const second of [0,2,5]){
   await page.waitForTimeout(Math.max(0,start+second*1000-Date.now()))
   const frame=await page.screenshot({clip:region,path:join(out,'entity-'+second+'s.png')})
   result.frames.push({targetSeconds:second,elapsedMs:Date.now()-start,...(second?{percentDifferentFromFirst:await delta(result.first,frame)}:{})})
   if(!second)result.first=frame
 }
 delete result.first
 assert.ok(result.frames.slice(1).every(s=>s.percentDifferentFromFirst>.01),'Entity pixels did not change enough')
 await shot('awakening')
 await page.mouse.move(840,420);await page.waitForTimeout(500)
 await shot('cursor-before')
 const camera=()=>page.locator('[data-camera]').first().getAttribute('data-camera',{timeout:3000}).catch(()=>null)
 const before=await camera();assert.ok(before,'Expected camera diagnostics')
 await page.mouse.move(1240,250,{steps:18});await page.waitForTimeout(900)
 await shot('cursor-after')
 result.pointer={before,after:await camera()}
 if(before!==null)assert.notEqual(before,result.pointer.after)
 await page.getByRole('button',{name:'Pause scene motion'}).click()
 await page.waitForTimeout(600)
 const frozen=await page.screenshot({clip:region});await page.waitForTimeout(450)
 result.pausedDifference=await delta(frozen,await page.screenshot({clip:region}))
 assert.ok(result.pausedDifference<.15,'Paused scene continued animating')
 await page.getByRole('button',{name:'Resume scene motion'}).click()
 // Move the native scroll position directly across the measured sticky interval.
 const range=await page.locator('.scroll-story').evaluate(el=>[scrollY+el.getBoundingClientRect().top-parseFloat(getComputedStyle(el.firstElementChild).top),el.offsetHeight-el.firstElementChild.offsetHeight])
 for(let i=0;i<5;i++){
   await page.evaluate(y=>scrollTo({top:y,behavior:'instant'}),range[0]+range[1]*i/4)
   await page.waitForFunction(i=>document.querySelector('.story-stage').dataset.chapter===String(i),i)
   await page.waitForTimeout(900);await shot('scroll-'+i*25)
   result.chapters.push({percent:i*25,heading:await title(),camera:await camera()})
 }
 // A quick direction change must settle at the latest native scroll position.
 await page.evaluate(async([start,length])=>{
   for(const progress of [.15,.85,.4,.75,.25]){
     scrollTo({top:start+length*progress,behavior:'instant'})
     await new Promise(resolve=>setTimeout(resolve,60))
   }
 },range)
 await page.waitForFunction(()=>{
   const journey=Number(document.querySelector('.scroll-story')?.style.getPropertyValue('--journey'))
   return document.querySelector('.story-stage')?.dataset.chapter==='1'&&Math.abs(journey-.25)<.002
 })
 result.scrollReversal=true
 await atChapter(2)
 const modelSelect=page.getByLabel('Explore installed model')
 const tags=await modelSelect.locator('option').allTextContents()
 if(tags.length){
   const tag=tags.find(t=>t.includes('llama3.2:3b'))||tags[0]
   const label=page.getByRole('button',{name:tag,exact:true})
   const box=await label.boundingBox();assert.ok(box)
   const x=box.x+box.width/2,y=box.y+box.height/2
   await page.mouse.move(x,y);await page.waitForTimeout(450)
   assert.equal(await modelSelect.inputValue(),tag)
   await page.mouse.click(x,y);await page.mouse.move(20,70);await page.waitForTimeout(500)
   assert.equal(await modelSelect.inputValue(),tag)
   await shot('model-selected')
   result.selectedModel=tag
   await page.getByRole('button',{name:'Playground',exact:true}).click()
   await page.waitForURL('**/#ai-playground')
   await page.waitForFunction(tag=>document.querySelector('.aw-inspector-body select')?.value===tag,tag)
   const history=page.getByRole('button',{name:'Toggle conversation history'})
   assert.equal(await history.getAttribute('aria-expanded'),'false')
   await history.click()
   await page.getByRole('complementary',{name:'Conversation history'}).waitFor()
   await history.click()
   await page.locator('#chat-history').waitFor({state:'hidden'})
   await shot('playground')
   await page.getByRole('button',{name:'Turn notes into JSON'}).click()
   const message=page.getByRole('textbox',{name:'Message',exact:true})
   assert.match(await message.inputValue(),/JSON/)
   assert.ok(await message.evaluate(el=>el===document.activeElement))
   assert.ok(await page.getByRole('button',{name:'Compare two approaches'}).isDisabled())
   for(const [action,hash] of [['Benchmark','benchmark-lab'],['Compare','model-arena']]){
     await newVisit();await atChapter(2);await modelSelect.selectOption(tag)
     await page.getByRole('button',{name:action,exact:true}).click();await page.waitForURL('**/#'+hash)
     await page.getByRole('heading',{name:'Experiment configuration'}).waitFor()
     const choices=await page.locator('input:checked').evaluateAll(nodes=>nodes.map(n=>n.closest('label')?.innerText||n.value))
     assert.ok(choices.some(t=>t.includes(tag)),'Expected model selection in '+hash+': '+choices)
   }
 }
 await newVisit()
 await page.getByRole('button',{name:'Play guided tour'}).click()
 const seen=[]
 for(let i=0;i<5;i++){
   await page.waitForFunction(n=>document.querySelector('.story-stage')?.dataset.chapter===String(n),i,{timeout:16000})
   seen.push(await title())
 }
 await page.getByRole('button',{name:'End tour'}).waitFor({state:'hidden'})
 result.guidedTour=seen
 await page.getByRole('button',{name:'Enter the workspace'}).click()
 await page.waitForURL('**/#ai-playground')
 if(result.selectedModel)assert.equal(await page.getByRole('button',{name:'Toggle conversation history'}).getAttribute('aria-expanded'),'false')
 await newVisit()
 await atChapter(0)
 await page.getByRole('button',{name:'Play guided tour'}).click()
 await page.mouse.wheel(0,100)
 await page.getByRole('button',{name:'End tour'}).waitFor({state:'hidden'})
 await atChapter(0)
 await page.getByRole('button',{name:'Replay intro'}).click()
 await page.getByRole('button',{name:'Skip intro'}).click()
 assert.equal(await stage.getAttribute('data-intro'),'false')
 await page.getByRole('button',{name:'Toggle navigation'}).click()
 await page.getByRole('dialog',{name:'Workspace menu'}).waitFor()
 await page.waitForTimeout(450);await shot('navigation');await page.keyboard.press('Escape')
 for(const [width,height] of [[1440,900],[768,1024],[390,844]]){
   await page.setViewportSize({width,height});await page.waitForTimeout(600)
   await atChapter(0);await shot('viewport-'+width)
   for(const i of [0,2,4]){
     await atChapter(i)
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'Overflow at '+width)
   }
   result.viewports.push(width)
 }
 await page.emulateMedia({reducedMotion:'reduce'})
 await newVisit()
 assert.equal(await page.getByRole('button',{name:'Replay intro'}).isDisabled(),true)
 await atChapter(2);await modelSelect.waitFor();await shot('reduced-motion')
 // Delayed room assets must appear even while reduced motion keeps rendering idle.
 const quietPage=await ctx.newPage()
 await quietPage.setViewportSize({width:1366,height:820})
 await quietPage.emulateMedia({reducedMotion:'reduce'})
 await quietPage.route('**/rooms/*.webp',async route=>{
   await new Promise(resolve=>setTimeout(resolve,1800))
   await route.continue()
 })
 await quietPage.goto(base,{waitUntil:'domcontentloaded'})
 await quietPage.locator('.universe-stage canvas').waitFor()
 await quietPage.waitForTimeout(300)
 const unloaded=await quietPage.screenshot({clip:region})
 await quietPage.waitForTimeout(2300)
 const loaded=await quietPage.screenshot({clip:region})
 result.delayedTextureDifference=await delta(unloaded,loaded)
 assert.ok(result.delayedTextureDifference>1,'Reduced-motion image load did not repaint')
 await quietPage.close()

 const fallback=await ctx.newPage()
 await fallback.addInitScript(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes('webgl')?null:original.call(this,type,...args)}})
 await fallback.goto(base)
 await fallback.locator('[data-engine="fallback"]').first().waitFor({timeout:12000})
 const skip=fallback.getByRole('button',{name:'Skip intro'});if(await skip.isVisible())await skip.click()
 await fallback.getByRole('button',{name:'Chapter 3, Gallery'}).click()
 await fallback.getByLabel('Explore installed model').waitFor()
 await fallback.screenshot({path:join(out,'fallback.png')})
 result.fallback=true
 assert.deepEqual(result.errors,[]);assert.deepEqual(result.external,[])
}finally{
 delete result.first
 writeFileSync(join(out,'visual-verification.json'),JSON.stringify(result,null,2))
 console.log(JSON.stringify(result,null,2));await browser.close()
}

