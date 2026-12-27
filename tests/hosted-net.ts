import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import path from 'node:path'
import type { Browser, Page, WebSocketRoute } from 'playwright'
import { launch } from './launch'
import { menuOf } from './menu'

/**
 * Phones on the public site when the network lets them down. It serves the release files and stands in for
 * the public signalling server. Data channels are real.
 */
const root=path.resolve('dist'), base='https://family.example/Party-Pack/', title='Wild Cards'
const spy=`window.channels=[];const make=RTCPeerConnection.prototype.createDataChannel
RTCPeerConnection.prototype.createDataChannel=function(...a){const c=make.apply(this,a);channels.push(c);return c}`
/** Messages vanish and nothing reports an error, as when somebody walks out of range. */
const silence=(p:Page)=>p.evaluate(()=>{for(const c of (window as unknown as {channels:RTCDataChannel[]}).channels) c.send=()=>{}})

async function party(browser:Browser) {
  const peers=new Map<string,WebSocketRoute>(), errors:string[]=[], net={down:false}
  let ids=0
  async function device(options:object,script='') {
    const ctx=await browser.newContext({serviceWorkers:'block',...options})
    ctx.on('weberror',e=>errors.push(e.error().message))
    await ctx.routeWebSocket('wss://0.peerjs.com/**',ws=>{
      const id=new URL(ws.url()).searchParams.get('id')!
      peers.set(id,ws)
      ws.onMessage(raw=>{
        const message=JSON.parse(String(raw))
        if(!message.dst) return
        const to=peers.get(message.dst)
        if(to) to.send(JSON.stringify({...message,src:id}))
        else ws.send(JSON.stringify({type:'EXPIRE',src:message.dst,dst:id}))
      })
      ws.send(JSON.stringify({type:'OPEN'}))
    })
    await ctx.route('**/*',route=>{
      const url=route.request().url().split('?')[0]
      if(url.startsWith('https://0.peerjs.com/')) return net.down?route.abort():route.fulfill({body:'test-'+(++ids),headers:{'Access-Control-Allow-Origin':'*'}})
      const file=path.resolve(root,decodeURIComponent(url.slice(base.length)) || 'index.html')
      return existsSync(file)?route.fulfill({path:file}):route.fulfill({status:404})
    })
    if(script) await ctx.addInitScript(script)
    const page=await ctx.newPage()
    page.setDefaultTimeout(25000)
    return page
  }
  const phone=(script='')=>device({viewport:{width:360,height:680},isMobile:true,hasTouch:true},script)
  const tv=await device({viewport:{width:1280,height:720}}), {screen,press}=menuOf(tv)
  await tv.goto(base)
  await screen('Host a party')
  await press('Host a party')
  await screen('Pick a game')
  await press(title)
  await screen(title+'. Play')
  await press('Play')
  const link=base+'phone.html#'+(await screen(title+', ready')).split(', ')[2]
  return {tv,phone,link,press,net,errors}
}
const says=(p:Page,text:string)=>p.locator('#state',{hasText:text}).waitFor()

/** A dead link nobody noticed, then a new tab in the middle of a round. */
async function dropouts(browser:Browser) {
  const {tv,phone,link,press,errors}=await party(browser), family:Page[]=[]
  for(let i=0;i<3;i++) {
    const p=await phone(spy)
    await p.goto(link)
    await p.locator('#cast button').nth(i).tap()
    await p.locator('#profile').waitFor()
    family.push(p)
  }
  await press('Start round')
  await tv.locator('#partyRound[data-phase=guide]').waitFor()
  await tv.click('#next')
  await tv.locator('#partyRound[data-phase=brief]').waitFor()
  await tv.click('#tvMenu')
  await tv.click('#next')
  await tv.locator('#partyRound[data-step=write]').waitFor()
  const nana=family[1], box=(p:Page)=>p.locator('#roundBody textarea').first()
  // With one card written, a phone that returns goes on with the second.
  const first=async(p:Page)=>{ await p.getByText('Edit first card').tap(); return box(p).inputValue() }
  await box(nana).fill('Before')
  await nana.waitForTimeout(300)
  await silence(nana)
  await box(nana).fill('Out of range')
  await says(nana,'Reconnecting')
  await box(nana).waitFor()
  await nana.waitForTimeout(500)
  // The TV gives the draft back, so it must have heard the last words.
  await nana.reload()
  assert.equal(await first(nana),'Out of range')

  // Scanning opens a new tab, and phones hide the old one then.
  const show=(p:Page,hidden:boolean)=>p.evaluate(hidden=>{
    Object.defineProperty(document,'hidden',{value:hidden,configurable:true})
    document.dispatchEvent(new Event('visibilitychange'))
  },hidden)
  await show(nana,true)
  const again=await nana.context().newPage()
  await again.goto(link)
  assert.equal(await first(again),'Out of range')
  await show(again,true)
  await show(nana,false)
  await says(nana,'Open in another tab')
  assert.equal(await tv.locator('#partyRound article').count(),3)
  const kept=()=>again.evaluate(()=>Object.keys(localStorage).filter(key=>/[a-f0-9]{64}$/.test(key)).length)
  assert.equal(await kept(),1)
  const saved=await again.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))
  assert.ok(!saved.includes(link.split('#')[1]))
  assert.deepEqual(errors,[])
  console.log('A silent dropout loses no words, and a new tab keeps the seat.')
}

/** What a phone says when it cannot get through. */
async function reasons(browser:Browser) {
  const {phone,link,net,errors}=await party(browser)
  const stuck=await phone('RTCPeerConnection.prototype.setRemoteDescription=RTCPeerConnection.prototype.addIceCandidate=()=>new Promise(()=>{})'), began=Date.now()
  const lost=await phone()
  await Promise.all([
    stuck.goto(link).then(()=>says(stuck,'Can’t connect to the TV')).then(()=>assert.ok(Date.now()-began<12000,'soon enough')),
    lost.goto(base+'phone.html#ABCDEFGHJKLMNPQR').then(()=>says(lost,'Can’t find the TV'))
  ])
  assert.ok(await stuck.locator('#again').isVisible())
  net.down=true
  const alone=await phone()
  await alone.goto(link)
  await says(alone,'No connection')
  net.down=false
  // It keeps looking by itself.
  await alone.locator('#cast button').first().waitFor()
  // Seats of old games go away.
  await alone.evaluate(()=>localStorage.setItem(Object.keys(localStorage).find(key=>/[a-f0-9]{64}$/.test(key))!.replace(/.{64}$/,'a'.repeat(64)),
    JSON.stringify({token:'A',tab:'B',seen:0,used:Date.now()-3*3600000})))
  await alone.reload()
  await alone.locator('#cast button').first().waitFor()
  assert.ok(!await alone.evaluate(()=>Object.keys(localStorage).some(key=>key.endsWith('aaaa'))))
  assert.deepEqual(errors,[])
  console.log('Phones say what is wrong and keep trying.')
}

async function run() {
  assert.ok(existsSync(path.join(root,'.nojekyll')),'Run npm run build first')
  const browser=await launch()
  try { await Promise.all([dropouts(browser),reasons(browser)]) } finally { await browser.close() }
}
run().catch(error=>{ console.error(error); process.exitCode=1 })
