import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { buildSync } from 'esbuild'
import { makeHost } from '../tools/serve'
import { launch } from './launch'
import { cardAt } from './shelf'

async function run(){
  const server=makeHost(false)
  server.listen(0)
  await once(server,'listening')
  const browser=await launch('--disable-webgl')
  try {
    const peer=process.env.SOFA_PEER==='1'
    const context=await browser.newContext({viewport:{width:1800,height:1000}})
    context.setDefaultTimeout(15000)
    const page=await context.newPage()
    const errors:string[]=[]
    context.on('weberror',event=>errors.push(event.error().name))
    // Apply the same temporary definition before both the TV and phone entry points.
    for(const [bundle,entry] of [['tv','main'],['phone','phone']]){
      const body=buildSync({
        stdin:{contents:"import './tests/fixtures/live'; import './src/"+entry+"'",resolveDir:process.cwd()},
        bundle:true,write:false,minify:true,alias:{tone:'tone/build/esm/index.js'}
      }).outputFiles[0].text
      await context.route('**/bundles/'+bundle+'.js*',route=>route.fulfill({contentType:'text/javascript',body}))
    }
    const base='http://localhost:'+(server.address() as AddressInfo).port+'/'
    await page.goto(peer?base:base+'practice.html')
    const tv=peer?page:page.frameLocator('#tv')
    async function press(label:string,x:number,y:number){
      await tv.locator('canvas[aria-label*="'+label+'"]').waitFor()
      await page.waitForTimeout(700)
      const rect=await tv.locator('#stage canvas').boundingBox()
      assert.ok(rect)
      await page.mouse.click(rect.x+x*rect.width/1600,rect.y+y*rect.height/900)
    }
    await press('Host a party',335,572)
    await press('Pick a game',...cardAt('Noise Complaint'))
    await press('Noise Complaint. Play',790,408)
    const phones=await Promise.all([1,2].map(async i=>{
      if(!peer)return page.frameLocator('#phone'+i)
      const lobby=tv.locator('canvas[aria-label*="Noise Complaint, ready"]')
      await lobby.waitFor()
      const code=(await lobby.getAttribute('aria-label'))!.split(', ')[2]
      const phone=await context.newPage()
      await phone.setViewportSize({width:360,height:700})
      phone.on('websocket',ws=>{if(new URL(ws.url()).pathname==='/relay')errors.push('Used relay')})
      await phone.goto(base+'phone.html#'+code).catch(()=>{throw Error('Phone failed to load')})
      return phone
    }))
    for(const [i,phone] of phones.entries()){
      await phone.locator('#cast button').nth(i).click()
      await phone.locator('#badge').filter({hasText:'Seat '+(i+1)}).waitFor()
    }
    const start=phones[0].locator('#hostNext:enabled').filter({hasText:'Start game'})
    await start.click()
    const [a,b]=phones.map(phone=>phone.locator('#live button'))
    const inputs=(text:string)=>tv.locator('#inputs').filter({hasText:text}).waitFor({state:'attached'})
    await inputs('[[],[]]')
    assert.equal(await phones[1].locator('#hostBar').isVisible(),false)
    assert.equal(await phones[0].locator('#round').isVisible(),false)
    await a.dispatchEvent('pointerdown')
    await b.dispatchEvent('pointerdown')
    await inputs('[[-1,0],[1,0]]')
    await page.waitForTimeout(800)
    // Under the Canvas renderer, the blue and orange dots should have moved apart.
    const colors=await tv.locator('#stage canvas').evaluate(node=>{
      const ctx=(node as HTMLCanvasElement).getContext('2d')!
      return [[400,330],[1200,530]].map(([x,y])=>Array.from(ctx.getImageData(x,y,1,1).data))
    })
    assert.deepEqual(colors,[[17,170,255,255],[255,170,17,255]])
    await a.dispatchEvent('pointerup')
    await inputs('[[],[1,0]]')
    await b.dispatchEvent('pointerup')
    await inputs('[[],[]]')
    // A phone sent to the background must stop steering without a pointer-up.
    await b.dispatchEvent('pointerdown')
    await inputs('[[],[1,0]]')
    await b.evaluate(button=>button.ownerDocument.dispatchEvent(new Event('visibilitychange')))
    await inputs('[[],[]]')
    if(peer){
      const second=phones[1]
      if(!('reload' in second))throw Error('Expected a separate phone')
      await b.dispatchEvent('pointerdown')
      await inputs('[[],[1,0]]')
      await second.reload()
      await inputs('[[],[]]')
      await b.filter({hasText:'Move 2'}).waitFor()
      await b.dispatchEvent('pointerdown')
      await inputs('[[],[1,0]]')
      await b.dispatchEvent('pointerup')
      await inputs('[[],[]]')
    }
    const back=phones[0].locator('#hostBack:enabled')
    await back.click()
    await page.waitForTimeout(400)
    await back.click()
    await tv.locator('#inputs').waitFor({state:'detached'})
    await start.waitFor()
    for(const phone of phones)await phone.locator('#live').waitFor({state:'hidden'})
    await start.click()
    await inputs('[[],[]]')
    await a.dispatchEvent('pointerdown')
    await inputs('[[-1,0],[]]')
    if(peer)await page.keyboard.press('Escape')
    else await press('Noise Complaint, playing',1470,55)
    await start.waitFor()
    assert.deepEqual(errors,[])
    console.log(peer?'PeerJS':'Practice','verified two independent controllers, releases and lobby return.')
  } finally {
    await browser.close()
    server.close()
  }
}

run().then(()=>process.exit(0),error=>{console.error(error);process.exit(1)})
