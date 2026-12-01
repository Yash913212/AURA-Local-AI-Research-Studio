import assert from 'node:assert/strict'

/** Bound the NDJSON stream to a browser test fixture so usage can be inspected
 * before the terminal response. No requests write to the actual chat database. */
export async function verifyStreamingUI(browser, base) {
  const context = await browser.newContext({reducedMotion:'reduce'})
  const page = await context.newPage()
  const record = {id:'stream-fixture',title:'Stream fixture',messages:[]}
  try {
    await context.route('**/api/conversations',route=>route.fulfill({json:[record]}))
    await context.route('**/api/conversations/stream-fixture',route=>route.fulfill({json:record}))
    await page.addInitScript(()=>{
      const next=window.fetch.bind(window)
      window.fetch=async(input,options)=>{
        const path=typeof input==='string'?input:input.url
        if (!path.endsWith('/stream-fixture/generate')) return next(input,options)
        const body=new ReadableStream({start(controller){
          const emit=item=>controller.enqueue(new TextEncoder().encode(JSON.stringify(item)+'\n'))
          emit({type:'text',text:'Measured reply'})
          emit({type:'usage',tokens:7,received_tokens_per_second:14.5})
          window.finishFixture=()=>{emit({type:'done',metrics:{tokens_generated:7}});controller.close()}
        }})
        return new Response(body,{headers:{'Content-Type':'application/x-ndjson'}})
      }
    })
    await page.goto(base+'/#ai-playground')
    await page.getByLabel('Message',{exact:true}).fill('Streaming fixture')
    await page.getByRole('button',{name:'Send',exact:true}).click()
    await page.getByText('7 received tokens',{exact:true}).waitFor()
    await page.getByText('14.5 tok/s received',{exact:true}).waitFor()
    await page.evaluate(()=>window.finishFixture())
    await page.getByText('7 received tokens',{exact:true}).waitFor({state:'hidden'})
    assert.equal(await page.getByText('14.5 tok/s received',{exact:true}).count(),0)
  } finally {
    await context.close()
  }
}
