import { launch } from './launch'
import { cardAt } from './shelf'
import path from 'node:path'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import type { Page } from 'playwright'
import { makeHost } from '../tools/serve'

/**
 * One phone closes while everybody writes. The TV waits, the host goes on without it, and the
 * phone is back for the next round with its score. SOFA_GAME picks one game.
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
    for(const [index,title] of ['Copycats','Front Page Faces','Noise Complaint'].entries()) {
      const slug=title.toLowerCase().replaceAll(' ','-')
      if(process.env.SOFA_GAME && process.env.SOFA_GAME!==slug) continue
      const open=async (width:number,height:number,phone:boolean)=>{
        const p=await browser.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone})
        p.on('pageerror',e=>errors.push(e.message))
        return p
      }
      const tv=await open(1280,720,false)
      const snap=async (p:Page,name:string)=>{
        if(process.env.SOFA_PREVIEW) await p.screenshot({path:path.join(process.env.SOFA_PREVIEW,slug+'-'+name+'.png')})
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
      await tv.goto(base)
      await screen('Host a party')
      await press(335,572)
      await screen('Pick a game')
      await press(...cardAt(title))
      await screen(title+'. Play')
      await press(790,408)
      const code=(await screen(title+', ready')).split(', ')[2]
      const phones:Page[]=[]
      for(const [i,name] of ['Dad','Nana','Sam','Kiddo'].entries()) {
        const p=await open(360,680,true)
        phones.push(p)
        await p.goto(origin+'phone.html#'+code)
        await p.fill('#name',name)
        await p.locator('#cast button').nth(i).tap()
        await p.locator('#profile').waitFor()
      }
      // Front Page Faces still has a write and a vote phase. The other games run on steps.
      const writing=index===1?'[data-phase=write]':'[data-phase=step]:not([data-step=vote])', voting=index===1?'[data-phase=vote]':'[data-step=vote]'
      const [boss,,,kiddo]=phones, others=phones.slice(0,3)
      const host=()=>boss.locator('#hostNext:enabled').tap()
      const seat=kiddo.url()
      await host()
      await tv.locator('#partyRound[data-phase=guide]').waitFor()
      await host()
      await tv.locator('#partyRound[data-phase=brief]').waitFor()
      const send=async (p:Page)=>{
        const round=p.locator('#round'+writing)
        await round.waitFor()
        if(await round.locator('canvas:visible').count() && index===0) {
          const box=(await round.locator('canvas').boundingBox())!
          await p.mouse.move(box.x+50,box.y+50)
          await p.mouse.down()
          await p.mouse.move(box.x+120,box.y+90,{steps:3})
          await p.mouse.up()
          return round.locator('button:has-text("Send drawing")').tap()
        }
        if(index===0) await round.locator('form input').fill('Tuna')
        if(index===2) await round.locator('[data-mix]').tap()
        if(index===1) await round.locator('[data-mask]').first().tap()
        await round.locator(index===0?'form button':index===1?'[data-print]':'[data-submit]').tap()
      }
      const vote=(voters:Page[],choices:number)=>Promise.all(voters.map(async p=>{
        await p.locator('#round'+voting+' [data-vote]').first().waitFor({timeout:60000})
        assert.equal(await p.locator('[data-vote]').count(),choices)
        await p.locator('[data-vote]').first().tap()
      }))
      const score=async (p:Page)=>Number((await p.locator('#roundScore').innerText()).match(/(\d+) points? •/)![1])

      // Round one with everybody, so there is a score to keep.
      await host()
      await Promise.all(phones.map(send))
      await tv.locator('#partyRound'+voting).waitFor()
      await host()
      await vote(phones,3)
      await kiddo.locator('#roundScore').waitFor({timeout:20000})
      await boss.locator('#roundScore').waitFor()
      const kept=await score(kiddo)

      // Round two. Kiddo's phone closes. In Copycats Kiddo is the odd cat, so the TV has to deal again.
      await tv.evaluate('window.dice=Math.random;Math.random=()=>.99')
      await host()
      await tv.locator('#partyRound[data-phase=brief]').waitFor()
      await tv.evaluate('Math.random=window.dice')
      await host()
      await kiddo.locator('#round'+writing).waitFor()
      await kiddo.goto('about:blank')
      await Promise.all(others.map(send))
      await tv.locator('strong.waiting').filter({hasText:'Waiting for #4 Kiddo   •   Wake your phone'}).waitFor()
      await boss.locator('#hostBar').waitFor()
      await tv.waitForTimeout(12000)
      assert.equal(await tv.locator('#skip').count()+await boss.locator('#hostSkip:visible').count(),0,'Nobody is rushed')
      await tv.locator('#skip').filter({hasText:'Go without Kiddo'}).waitFor({state:'attached',timeout:30000})
      await boss.locator('#hostSkip:enabled').filter({hasText:'Go without Kiddo'}).waitFor()
      assert.equal(await phones[1].locator('#hostBar').isVisible(),false)
      await snap(tv,'waiting')
      await snap(boss,'host')
      assert.ok(await tv.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      if(index===1) {
        await tv.click('#tvMenu')
        await tv.click('#skip')
        await tv.locator('#skip').filter({hasText:'Really go on?'}).waitFor()
        await tv.waitForTimeout(400)
        await tv.click('#skip')
      } else {
        await boss.locator('#hostSkip').tap()
        await boss.locator('#hostSkip').filter({hasText:'Really go on?'}).waitFor()
        await snap(boss,'host-sure')
        await tv.waitForTimeout(400)
        await boss.locator('#hostSkip').tap()
      }
      await tv.locator('strong.waiting').waitFor({state:'detached'})
      const again=await tv.locator('#partyRound').getAttribute('data-phase')==='brief'
      assert.equal(again,index===0)
      if(again) {
        await tv.locator('#brief').filter({hasText:'New secret questions'}).waitFor()
        await snap(tv,'redeal')
        await host()
        await Promise.all(others.map(send))
      }
      await tv.locator('#partyRound'+voting+' article').first().waitFor({timeout:15000})
      assert.equal(await tv.locator('#partyRound article').count(),3)
      await snap(tv,'three')
      await host()
      await vote(others,2)
      await tv.locator('#result').waitFor({timeout:20000})
      await boss.locator('#roundScore').waitFor()
      assert.equal(await tv.locator('article[data-seat="4"]').count(),0)
      await kiddo.goto(seat)
      await kiddo.locator('#round[data-phase=result]').waitFor({timeout:20000})
      assert.equal(await score(kiddo),kept,'The score is intact')
      await host()
      await tv.locator('#partyRound[data-phase=brief]').waitFor()
      await host()
      await kiddo.locator('#round'+writing).waitFor()
      assert.equal(await tv.locator('#partyRound article').count(),4,'Back in for the next question')
      await snap(tv,'back')
      console.log(title+' went on without a missing phone'+(again?', dealt again':'')+' and took it back.')
      for(const p of [tv,...phones]) await p.close()
    }
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
