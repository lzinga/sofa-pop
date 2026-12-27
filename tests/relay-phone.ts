import { launch } from './launch'
import { cardAt } from './shelf'
import path from 'node:path'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo, Socket } from 'node:net'
import type { Page } from 'playwright'
import { util } from 'peerjs'
import { makeHost } from '../tools/serve'

/**
 * Phones that cannot open a direct connection. They join through the server, play a Front Page Faces round
 * with an edited picture, and come back after a lost connection, a reload and a restart of the server.
 */
const phones={
  /** An ordinary phone. It must not need the relay. */
  Dad:'',
  /** The connection never gets anywhere, and never fails either. */
  Nana:`RTCPeerConnection.prototype.setRemoteDescription=RTCPeerConnection.prototype.addIceCandidate=()=>new Promise(()=>{})`,
  /** No direct connections in this browser at all. */
  Sam:`delete window.RTCPeerConnection;delete window.webkitRTCPeerConnection`,
  /** So slow that the direct connection and the relay open at about the same time. */
  Kiddo:`for(const name of ['setRemoteDescription','addIceCandidate']) {
    const real=RTCPeerConnection.prototype[name]
    RTCPeerConnection.prototype[name]=async function(d){await new Promise(r=>setTimeout(r,3900));return real.call(this,d)}
  }`
}
const spy=`window.sockets=[];window.WebSocket=class extends WebSocket {
  constructor(...a){super(...a);this.sent=[];if(this.url.includes('/relay'))sockets.push(this)}
  send(d){if(typeof d!=='string')this.sent.push(Array.from(new Uint8Array(d)));super.send(d)}
}`
type Spied=WebSocket & {sent:number[][]}
const relays=(p:Page)=>p.evaluate(()=>(window as unknown as {sockets:Spied[]}).sockets.map(s=>({open:s.readyState===1,sent:s.sent})))

async function run() {
  const server=makeHost(false), raw=new Set<Socket>()
  server.on('connection',s=>{raw.add(s);s.on('close',()=>raw.delete(s))})
  server.listen(0)
  await once(server,'listening')
  const port=(server.address() as AddressInfo).port, base='http://localhost:'+port+'/'
  const {origin}=await (await fetch(base+'discovery')).json()
  const browser=await launch('--host-resolver-rules=MAP *.local 127.0.0.1')
  const errors:string[]=[]
  try {
    const watch=(p:Page)=>{p.setDefaultTimeout(30000);p.on('pageerror',e=>{
      // PeerJS answers a step of the handshake after its connection was closed, because the relay won. Nobody notices.
      if(!/^Cannot read properties of null \(reading 'emitError'\)$/.test(e.message)) errors.push(e.message)
    });return p}
    const tv=watch(await browser.newPage({viewport:{width:1280,height:720}}))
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
    const stage=(phase:string)=>tv.locator('#partyRound'+(phase==='face' || phase==='vote'?'[data-step='+phase+']':'[data-phase='+phase+']')).waitFor({timeout:60000})
    await tv.goto(base)
    await screen('Host a party')
    await press(335,572)
    await screen('Pick a game')
    await press(...cardAt('Front Page Faces'))
    await screen('Front Page Faces. Play')
    await press(790,408)
    const code=(await screen('Front Page Faces, ready')).split(', ')[2], link=origin+'phone.html#'+code
    const family:Page[]=[], took:string[]=[]
    for(const [i,[name,broken]] of Object.entries(phones).entries()) {
      const device=await browser.newContext({viewport:{width:360,height:680},isMobile:true,hasTouch:true})
      // Nana still has the page of an earlier game open.
      const old=name==='Nana'?watch(await device.newPage()):undefined
      if(old) {
        await old.goto(origin+'phone.html#'+(code==='ABCDEF'?'GHJKLM':'ABCDEF'))
        await old.getByText('Can’t find the TV').waitFor()
      }
      const p=watch(await device.newPage())
      family.push(p)
      await p.addInitScript(spy+';'+broken)
      const began=Date.now()
      await p.goto(link)
      await p.locator('#cast button:enabled').first().waitFor()
      took.push(name+' '+((Date.now()-began)/1000).toFixed(1)+' s')
      await p.fill('#name',name)
      await p.locator('#cast button').nth(i).tap()
      await p.locator('#profile').waitFor()
      if(old) {
        await old.getByText('Open in another tab').waitFor()
        await old.reload()
        await old.waitForTimeout(6000)
        assert.ok(await p.locator('#profile').isVisible(),'The earlier tab takes nothing from the new one')
        await old.close()
      }
    }
    const [dad,nana,sam,kiddo]=family
    console.log('Joined: '+took.join(', '))
    await tv.waitForTimeout(6000)
    assert.match(await screen('Front Page Faces, ready'),/4 \/ 10 joined/)
    for(const p of family) assert.ok(await p.locator('#profile').isVisible(),'Everybody keeps one steady seat')
    const open=async (p:Page)=>(await relays(p)).filter(s=>s.open).length
    assert.equal((await relays(dad)).length,0,'A direct connection needs no relay')
    assert.equal(await open(nana),1)
    assert.equal(await open(sam),1)
    const hellos=(await relays(kiddo)).flatMap(s=>s.sent).length
    assert.ok(await open(kiddo)===(hellos?1:0),'Only one of two connections stays')

    await press(884,701)
    await stage('guide')
    await tv.click('#next')
    await stage('brief')
    await tv.click('#tvMenu')
    await tv.click('#next')
    await stage('face')
    await nana.locator('#round[data-step=face] [data-mask]').first().tap()
    const canvas=nana.locator('.editor .canvas canvas')
    await nana.locator('[data-tool=draw]').tap()
    const box=(await canvas.boundingBox())!
    await nana.mouse.move(box.x+box.width*.3,box.y+box.height*.3)
    await nana.mouse.down()
    await nana.mouse.move(box.x+box.width*.7,box.y+box.height*.6,{steps:12})
    await nana.mouse.up()
    await nana.locator('[aria-label^=Quote]').fill('Hé, ça marche! 🐈')
    // The connection drops in the middle of the work.
    await nana.evaluate(()=>(window as unknown as {sockets:Spied[]}).sockets.forEach(s=>s.close()))
    await nana.waitForFunction(()=>(window as unknown as {sockets:Spied[]}).sockets.at(-1)!.readyState===1 && document.querySelector('#round')?.checkVisibility())
    assert.equal(await nana.locator('[aria-label^=Quote]').inputValue(),'Hé, ça marche! 🐈')
    await nana.locator('[data-print]').tap()
    await nana.locator('#round[data-sent=true]').waitFor()
    type Sent={type:string;value?:{face?:string}}
    const entry=(await relays(nana)).flatMap(s=>s.sent).map(b=>util.unpack(new Uint8Array(b).buffer) as Sent)
      .find(m=>m.type==='action' && m.value?.face?.startsWith('data:image/jpeg'))!.value!.face!
    await nana.reload()
    await nana.locator('#round[data-sent=true]').waitFor()
    console.log('An edited picture of '+Math.round(entry.length/1024)+' KB went through the relay, and a reload kept the seat.')
    for(const p of [dad,sam,kiddo]) {
      await p.locator('#round[data-step=face] [data-mask]').first().tap()
      await p.locator('[data-print]').tap()
      await p.locator('#round[data-sent=true]').waitFor()
    }
    await stage('vote')
    for(const p of family) await p.locator('#round[data-step=vote] [data-pick]:enabled').first().waitFor({timeout:60000})
    const shown=await tv.locator('#partyRound img').evaluateAll(all=>all.map(i=>(i as HTMLImageElement).src))
    assert.ok(shown.includes(entry),'The TV shows exactly the picture that was sent')
    if(process.env.SOFA_PREVIEW) await tv.screenshot({path:path.join(process.env.SOFA_PREVIEW,'relay-vote.png')})

    // The server restarts. Its room lives on the TV, so everybody comes back to the same ballot.
    server.close()
    for(const s of raw) s.destroy()
    await once(server,'close')
    await tv.waitForTimeout(4000)
    server.listen(port)
    await once(server,'listening')
    await nana.waitForFunction(()=>(window as unknown as {sockets:Spied[]}).sockets.at(-1)!.readyState===1)
    for(const p of family) await p.locator('#round[data-step=vote] [data-pick]:enabled').first().tap()
    await stage('result')
    await tv.locator('#result').waitFor()
    for(const p of family) await p.locator('#round[data-phase=result]').waitFor()
    assert.equal(await tv.locator('#partyRound article').count(),4)
    console.log('Everybody voted after a restart of the server.')
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
