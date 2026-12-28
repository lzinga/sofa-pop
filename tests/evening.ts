import { launch } from './launch'
import { menuOf } from './menu'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import type { Page } from 'playwright'
import { makeHost } from '../tools/serve'

/** One room for a whole evening: phones stay connected from game to game. */
async function run() {
  const server=makeHost(false)
  server.listen(0)
  await once(server,'listening')
  const base='http://localhost:'+(server.address() as AddressInfo).port+'/'
  const browser=await launch()
  const errors:string[]=[]
  const track=(p:Page)=>{ p.on('pageerror',e=>errors.push(e.message)); p.setDefaultTimeout(20000); return p }
  try {
    const tv=track(await browser.newPage({viewport:{width:1280,height:720}})), {screen,press}=menuOf(tv)
    const snap=async(name:string,p=tv)=>{ if(process.env.SOFA_PREVIEW){ await p.waitForTimeout(500); await p.screenshot({path:path.join(process.env.SOFA_PREVIEW,'evening-'+name+'.png')}) } }
    // What the browser would do is up to the browser. Count what the page asks for.
    const wakeProbe=`(()=>{
      const locks=window.locks={held:0}
      Object.defineProperty(navigator,'wakeLock',{value:{request:async()=>{
        const lock=new EventTarget()
        locks.held++
        lock.release=async()=>{locks.held--;lock.dispatchEvent(new Event('release'))}
        return lock
      }}})
    })()`
    await tv.addInitScript(wakeProbe)
    const held=()=>tv.evaluate(()=>(window as unknown as {locks:{held:number}}).locks.held)
    /** Whether the browser would ask before it closes the page. */
    const warns=()=>tv.evaluate(()=>!dispatchEvent(new Event('beforeunload',{cancelable:true})))
    const lobby=async(title:string)=>{
      await screen('Pick a game')
      await press(title)
      await press('Play')
      return (await screen(title+', ready')).split(', ')[2]
    }
    await tv.goto(base)
    await press('Host a party')
    await screen('Pick a game')
    assert.equal(await held(),0)
    const code=await lobby('Copycats')
    assert.equal(await held(),1,'The screen stays on while a room is open')
    assert.equal(await warns(),false,'Nobody is here yet')

    const phones=await Promise.all(['Ann','Ben','Cat'].map(async()=>track(await (await browser.newContext({viewport:{width:360,height:640},isMobile:true,hasTouch:true})).newPage())))
    const [ann,ben,cat]=phones
    await ann.addInitScript(wakeProbe)
    const sit=async(p:Page,name?:string)=>{
      const seat=p.locator('#cast button:enabled').first()
      await seat.waitFor()
      if(name) await p.fill('#name',name)
      await seat.click()
      await p.locator('#badge').filter({hasText:'Seat'}).waitFor()
    }
    for(const [i,p] of phones.entries()){
      await p.goto(base+'phone.html#'+code)
      await sit(p,['Ann','Ben','Cat'][i])
    }
    await screen('3 / 10 joined')
    assert.equal(await warns(),true)
    await press('Lock room')
    await screen('locked')

    // Back to the shelf. Nobody loses the room, not even across a reload.
    await press('Change game')
    await snap('change')
    await press('Pick a game')
    await screen('Pick a game')
    await Promise.all(phones.map(p=>p.locator('#greeting',{hasText:'Look at the TV!'}).waitFor()))
    assert.ok(await ben.locator('#waiting').isVisible())
    assert.equal(await ben.locator('#options, #hostNext').filter({visible:true}).count(),0)
    await snap('shelf')
    await snap('phone-waiting',ben)
    await cat.reload()
    await cat.locator('#greeting',{hasText:'Look at the TV!'}).waitFor()
    // This one sleeps through the choice of the next game.
    await cat.goto('about:blank')
    assert.equal(await lobby('Wild Cards'),code,'The room keeps its code')
    await screen('locked')
    // The names are still there, and a locked room lets its own people in.
    await ben.locator('#cast button').first().waitFor()
    assert.equal(await ben.locator('#title').textContent(),'Wild Cards')
    assert.equal(await ben.inputValue('#name'),'Ben')
    assert.equal(await ben.locator('#cast .portrait').first().getAttribute('data-cast'),'wild-cards')
    await snap('phone-picking',ben)
    await sit(ben)
    await ben.locator('#hostNext').waitFor()
    await sit(ann)
    await ann.locator('#hostNext').waitFor()
    await ben.locator('#hostNext').waitFor({state:'hidden'})
    await cat.goto(base+'phone.html#'+code)
    await sit(cat)
    await screen('3 / 10 joined')
    const stranger=track(await (await browser.newContext()).newPage())
    await stranger.goto(base+'phone.html#'+code)
    await stranger.locator('#greeting',{hasText:'Room locked'}).waitFor()
    // Whoever the TV removes stays out while the room is locked.
    await press('Seat 3, Cat')
    await press('Remove')
    await cat.locator('#greeting',{hasText:'Room locked'}).waitFor()
    console.log('Phones, names, the host and the lock carried over to the next game.')

    await ann.locator('#hostNext:enabled').waitFor({timeout:1000}).catch(()=>{})
    await press('Unlock room')
    await sit(cat)
    await ann.locator('#hostNext:enabled').click()
    await tv.locator('#partyRound').waitFor()
    await tv.locator('#partyRound #next').first().waitFor({state:'attached'})
    console.log('The second game started from the phone of the first host.')
    await ann.locator('#hostNext:enabled').filter({hasText:'Let’s play!'}).click()
    await tv.locator('#partyRound[data-phase=brief]').waitFor()
    await ann.waitForFunction('window.locks.held===1')
    await tv.click('#tvMenu')
    await tv.click('#return')
    await tv.click('#return')
    await tv.locator('#partyRound').waitFor({state:'detached'})
    await ann.waitForFunction('window.locks.held===0')

    // Home ends the evening, after a question.
    await press('Change game')
    await press('Pick a game')
    await screen('Pick a game')
    await press('Home')
    await press('Stay')
    await press('Home')
    await snap('end')
    await press('End party')
    await screen('Host a party')
    await Promise.all([ann,ben,cat].map(p=>p.getByText('Game over!').waitFor()))
    assert.equal(await held(),0)
    assert.equal(await warns(),false)
    await press('Host a party')
    const fresh=await lobby('Copycats')
    assert.notEqual(fresh,code,'A new party has a new code')
    await ann.goto(base+'phone.html#'+fresh)
    await sit(ann)
    await screen('1 / 10 joined')
    await press('Change game')
    await press('New QR')
    await ann.getByText('Game over!').waitFor()
    assert.notEqual(await lobby('Wild Cards'),fresh,'New QR retires the old room')
    assert.deepEqual(errors,[])
    console.log('Home closed the room, and the next party got a fresh one.')
  } finally { await browser.close(); server.close() }
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
