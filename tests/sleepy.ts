import { launch } from './launch'
import { cardAt } from './shelf'
import path from 'node:path'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import type { Page } from 'playwright'
import { makeHost } from '../tools/serve'

/**
 * Phones that lock themselves, and tabs that get closed. Front Page Faces with three phones:
 * a phone is gone during the rules, another one after its answer, and links are opened twice.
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
    const watch=(p:Page)=>{p.on('pageerror',e=>errors.push(e.message));return p}
    const tv=watch(await browser.newPage({viewport:{width:1280,height:720}}))
    const snap=async (name:string)=>{
      if(process.env.SOFA_PREVIEW) await tv.screenshot({path:path.join(process.env.SOFA_PREVIEW,'sleepy-'+name+'.png')})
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
    const stage=(phase:string,timeout=30000)=>tv.locator('#partyRound'+(phase==='face' || phase==='vote'?'[data-step='+phase+']':'[data-phase='+phase+']')).waitFor({timeout})
    await tv.goto(base)
    await screen('Host a party')
    await press(335,572)
    await screen('Pick a game')
    await press(...cardAt('Front Page Faces'))
    await screen('Front Page Faces. Play')
    await press(790,408)
    const link=origin+'phone.html#'+(await screen('Front Page Faces, ready')).split(', ')[2]
    // One browser per phone, so a second tab shares its storage like on a real one.
    const devices=await Promise.all([0,1,2].map(()=>browser.newContext({viewport:{width:360,height:680},isMobile:true,hasTouch:true})))
    const phones:Page[]=[]
    for(const [i,device] of devices.entries()) {
      const p=watch(await device.newPage())
      phones.push(p)
      await p.goto(link)
      await p.fill('#name',['Dad','Nana','Sam'][i])
      await p.locator('#cast button').nth(i).tap()
      await p.locator('#profile').waitFor()
    }

    // A second tab next to a live one is another person, as on one computer.
    const guest=watch(await devices[0].newPage())
    await guest.goto(link)
    await guest.locator('#cast button:enabled').first().waitFor()
    await phones[0].locator('#profile').waitFor()
    await guest.close()
    console.log('A live tab keeps its seat.')

    // Scanning again leaves the first tab in the background, still running. The new tab continues in its seat.
    const background=(p:Page)=>p.evaluate(`{
      Object.defineProperty(document,'hidden',{configurable:true,value:true})
      document.dispatchEvent(new Event('visibilitychange'))
    }`)
    await background(phones[1])
    const rescan=watch(await devices[1].newPage())
    await rescan.goto(link)
    await rescan.locator('#profile').waitFor()
    assert.match(await rescan.locator('#badge').innerText(),/^Seat 2/)
    await phones[1].getByText('Open in another tab').waitFor({state:'attached'})
    assert.match(await screen('Front Page Faces, ready'),/3 \/ 10 joined/)
    await phones[1].close()
    phones[1]=rescan
    console.log('A second scan keeps the seat.')

    // Sam's phone locks while everybody reads the rules, which stay up long enough to count as read.
    await press(884,701)
    await stage('guide')
    await phones[2].close()
    await tv.waitForTimeout(10500)
    await tv.click('#next')
    await stage('brief')
    assert.match(await tv.locator('#brief p').first().innerText(),/happy to be on TV/,'The first brief does not repeat the rules')
    await tv.locator('strong.waiting').filter({hasText:'Sam'}).waitFor()
    await tv.waitForTimeout(9000)
    await snap('recap')
    await stage('brief')
    // The tab is gone, but the link still leads to the same seat.
    phones[2]=watch(await devices[2].newPage())
    await phones[2].goto(link)
    await stage('face')
    console.log('The brief waited for a lost phone, and a new tab took its seat back.')

    const send=async (p:Page)=>{
      await p.locator('#round[data-step=face] [data-mask]').first().tap()
      await p.locator('[data-print]').tap()
      await p.locator('#round[data-sent=true]').waitFor()
    }
    const late=watch(await browser.newPage({viewport:{width:360,height:680}}))
    await late.goto(link)
    await late.getByText('Game in progress').waitFor()
    await late.getByText('Waiting for this game to finish').waitFor()
    await late.close()

    // Sam answers, then the phone goes to sleep. The show and the vote go on until the TV needs Sam.
    await send(phones[2])
    await phones[2].goto('about:blank')
    await tv.waitForTimeout(1500)
    assert.equal(await tv.locator('strong.waiting').count(),0,'Nobody waits for a phone that has answered')
    await tv.click('#tvMenu')
    await tv.click('#mute')
    assert.equal(await tv.locator('#mute').innerText(),'Sound off')
    await tv.click('#tvMenu')
    await tv.click('#mute')
    assert.equal(await tv.locator('#mute').innerText(),'Sound on')
    await send(phones[0])
    await send(phones[1])
    await stage('vote')
    await phones[0].locator('#round[data-step=vote] [data-pick]:enabled').first().waitFor({timeout:45000})
    console.log('The show ran without the sleeping phone.')
    await tv.locator('strong.waiting').filter({hasText:'Sam'}).waitFor()
    await snap('vote')
    await phones[2].goto(link)
    for(const p of phones) await p.locator('[data-pick]:enabled').first().tap()
    await stage('result')
    await tv.locator('#result').waitFor()

    // The same link in a third tab after a crash: the newest tab wins and the old one stands down.
    const twin=watch(await devices[1].newPage())
    await twin.addInitScript(token=>{ if(location.hash) for(const [k,v] of Object.entries(token)) sessionStorage.setItem(k,v as string) },
      await phones[1].evaluate(()=>({...sessionStorage})))
    await twin.goto(link)
    await twin.locator('#round[data-phase=result],#round[data-phase=wait]').first().waitFor()
    await phones[1].getByText('Open in another tab').waitFor()
    await tv.waitForTimeout(4000)
    assert.ok(await twin.locator('#round').isVisible(),'Two tabs do not fight over a seat')
    console.log('The newest tab keeps the seat.')
    assert.deepEqual(errors,[])
  } finally { await browser.close(); server.close() }
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
