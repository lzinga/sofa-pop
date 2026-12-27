import { launch } from './launch'
import { cardAt } from './shelf'
import path from 'node:path'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import type { Page } from 'playwright'
import { PNG } from 'pngjs'
import { makeHost } from '../tools/serve'

/**
 * A match that starts while one phone is asleep in the lobby, and work that has not been sent yet:
 * it survives a swipe back, Try again after a lost connection, and a camera that closed the page is explained.
 */
async function run() {
  const server=makeHost(false)
  server.listen(0)
  await once(server,'listening')
  const base='http://localhost:'+(server.address() as AddressInfo).port+'/'
  const {origin}=await (await fetch(base+'discovery')).json()
  const browser=await launch('--host-resolver-rules=MAP *.local 127.0.0.1')
  const errors:string[]=[]
  try {
    const open=async (width:number,height:number,phone:boolean)=>{
      const p=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone})
      p.on('pageerror',e=>errors.push(e.message))
      return p
    }
    const tv=await open(1280,720,false)
    const snap=async (p:Page,name:string)=>{
      if(process.env.SOFA_PREVIEW) await p.screenshot({path:path.join(process.env.SOFA_PREVIEW,'drafts-'+name+'.png')})
    }
    const screen=async (name:string)=>{
      const canvas=tv.locator('canvas[aria-label*="'+name+'"]')
      await canvas.waitFor()
      return (await canvas.getAttribute('aria-label'))!
    }
    const press=async (x:number,y:number)=>{
      await tv.mouse.click(x*.8,y*.8)
      await tv.mouse.move(4,4)
      await tv.waitForTimeout(700)
    }
    const stage=(phase:string)=>tv.locator('#partyRound'+(phase==='face' || phase==='vote'?'[data-step='+phase+']':'[data-phase='+phase+']')).waitFor()
    // The laptop has no Wi-Fi at first.
    let wifi=false
    await tv.route('**/discovery',route=>wifi?route.continue():route.fulfill({json:{origin:null}}))
    await tv.goto(base)
    await screen('Host a party')
    await press(335,572)
    await screen('Pick a game')
    await press(...cardAt('Front Page Faces'))
    await screen('Front Page Faces. Play')
    await press(790,408)
    const link=origin+'phone.html#'+(await screen('Front Page Faces, ready')).split(', ')[2]
    /** The dark share of the place where the TV shows its code. */
    const code=async ()=>{
      const {data}=PNG.sync.read(await tv.screenshot({clip:{x:125,y:248,width:178,height:178}}))
      let dark=0
      for(let i=0;i<data.length;i+=4) if(data[i]<130) dark++
      return dark*4/data.length
    }
    await tv.waitForTimeout(700)
    assert.ok(await code()<.3)
    wifi=true
    for(let n=0;n<20 && await code()<.3;n++) await tv.waitForTimeout(500)
    assert.ok(await code()>.3,'The code appears once the server has an address')
    console.log('The code appeared after the Wi-Fi came up.')
    const join=async (i:number,name:string)=>{
      const p=await open(360,680,true)
      // Lets the test cut the direct connection to the TV, and the way through the server.
      await p.addInitScript(()=>{
        const lines:RTCPeerConnection[]=[], Real=RTCPeerConnection
        Object.assign(window,{lines})
        window.RTCPeerConnection=class extends Real { constructor(...a:ConstructorParameters<typeof Real>){super(...a);lines.push(this)} }
        const Socket=WebSocket
        window.WebSocket=class extends Socket {
          constructor(url:string|URL,protocols?:string|string[]){super('cut' in window && String(url).includes('/relay')?String(url).replace('/relay','/cut'):url,protocols)}
        }
      })
      await p.goto(link)
      await p.fill('#name',name)
      await p.locator('#cast button').nth(i).tap()
      await p.locator('#profile').waitFor()
      return p
    }
    const [boss,nana,sam]=[await join(0,'Dad'),await join(1,'Nana'),await join(2,'Sam')]

    // Two awake phones are too few, so everybody hears who has to wake up.
    await nana.goto('about:blank')
    await screen('Nana (saved)')
    await boss.locator('#hostNext:disabled').waitFor()
    await boss.locator('#hostWhy').filter({hasText:'Waiting for Nana'}).waitFor()
    await snap(tv,'too-few')
    const kid=await join(3,'Kiddo')
    await snap(tv,'asleep')
    await boss.locator('#hostNext:enabled').tap()
    await stage('guide')
    await tv.locator('#lead').filter({hasText:'Dad, tap'}).waitFor()
    await snap(tv,'guide')
    await boss.locator('#hostNext:enabled').filter({hasText:'Let’s play!'}).tap()
    await stage('face')
    assert.equal(await tv.locator('#partyRound article').count(),3)
    assert.equal(await tv.locator('strong.waiting').count(),0,'Nobody waits for Nana')
    await nana.goto(link)
    await nana.getByText('Look at the TV!').waitFor()
    console.log('The match started without a sleeping phone.')

    const quote=sam.locator('[aria-label^=Quote]')
    const kept=async (why:string)=>{
      await sam.locator('[data-print]').waitFor()
      assert.equal(await quote.inputValue(),'Still here',why)
    }
    await sam.locator('[data-mask]').first().tap()
    await quote.fill('Still here')
    for(let i=0;i<2;i++){
      await sam.goBack()
      await sam.waitForTimeout(400)
      assert.equal(sam.url(),link)
      await kept('Back stays on the page')
    }
    console.log('A swipe back keeps the draft.')

    await sam.route('**/signal/**',route=>route.abort())
    await sam.evaluate(()=>{Object.assign(window,{cut:true})})
    await sam.evaluate(()=>(window as unknown as {lines:RTCPeerConnection[]}).lines.forEach(l=>l.close()))
    await sam.getByText('Can’t find the TV').waitFor({timeout:40000})
    await sam.locator('#retry').tap()
    await sam.getByText('Can’t find the TV').waitFor()
    await sam.unroute('**/signal/**')
    await sam.evaluate(()=>{delete (window as unknown as {cut?:boolean}).cut})
    await sam.locator('#retry').tap()
    await kept('Try again keeps the draft')
    console.log('Try again keeps the draft.')

    // The camera is open when the phone throws the page away.
    const chooser=kid.waitForEvent('filechooser')
    await kid.getByText('Take selfie').tap()
    await chooser
    assert.equal(await kid.getByText('Photo lost').count(),0)
    const question=await kid.locator('.headline').textContent()
    // A browser that Android closed may come back without the tab's own storage.
    await kid.evaluate(()=>addEventListener('pagehide',()=>sessionStorage.clear()))
    await kid.reload()
    const lost=kid.getByText('Photo lost. Use your camera app, then Gallery.')
    await lost.waitFor()
    assert.ok((await lost.boundingBox())!.y<400,'The message is on the first screen')
    assert.equal(await kid.locator('.headline').textContent(),question)
    assert.deepEqual(await kid.locator('.sources button').allTextContents(),['Gallery','Take selfie'])
    await snap(kid,'photo-lost')
    await kid.reload()
    await kid.locator('[data-mask]').first().waitFor()
    assert.equal(await kid.getByText('Photo lost').count(),0,'It is only said once')
    assert.equal(await kid.locator('.sources button').first().textContent(),'Gallery','Gallery stays first')
    // Opening the photo needs memory as well, so the page may also be thrown away after the camera closed.
    await kid.route('**/held',()=>{})
    await kid.evaluate(()=>{URL.createObjectURL=()=>'/held'})
    const again=kid.waitForEvent('filechooser')
    await kid.getByText('Take selfie').tap()
    await (await again).setFiles({name:'selfie.png',mimeType:'image/png',buffer:Buffer.from('held')})
    await kid.getByText('Developing your photo').waitFor()
    await kid.reload()
    await lost.waitFor()
    console.log('A lost photo is explained.')

    await boss.locator('[data-mask]').first().tap()
    await kid.locator('[data-mask]').first().tap()
    for(const p of [boss,kid,sam]) {
      await p.locator('[data-print]').tap()
      await p.locator('#round[data-sent=true]').waitFor()
    }
    await stage('vote')
    assert.deepEqual(errors,[])
  } finally { await browser.close(); server.close() }
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
