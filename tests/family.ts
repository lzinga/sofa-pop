import { launch } from './launch'
import path from 'node:path'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { type Page } from 'playwright'
import { makeHost } from '../tools/serve'

async function run() {
  const server = makeHost(false)
  server.listen(0)
  await once(server,'listening')
  const base = 'http://localhost:'+(server.address() as AddressInfo).port+'/'
  const { origin } = await (await fetch(base+'discovery')).json()
  const browser = await launch('--host-resolver-rules=MAP *.local 127.0.0.1')
  const errors:string[]=[]
  const track=(p:Page) => {
    p.on('pageerror', e=>errors.push(e.message))
    return p
  }
  try {
    const tv=track(await browser.newPage({viewport:{width:1280,height:720}}))
    const screen=async (name:string) => {
      const canvas=tv.locator('canvas[aria-label*="'+name+'"]')
      await canvas.waitFor()
      return (await canvas.getAttribute('aria-label'))!
    }
    const press=async (x:number,y:number)=>{
      await tv.mouse.click(x*.8,y*.8)
      await tv.mouse.move(4,4)
      await tv.waitForTimeout(300)
    }
    const names=['Dad','Nana','Sam','Sam']
    const family=await Promise.all(names.map(async (_,i)=>track(await browser.newPage({
      viewport:{width:[390,320,360,412][i],height:680},isMobile:true,hasTouch:true
    }))))

    async function snap(page:Page,file:string) {
      if(process.env.SOFA_PREVIEW) await page.screenshot({
        path:path.join(process.env.SOFA_PREVIEW,file+'.png'),fullPage:true
      })
    }
    await tv.goto(base)
    await screen('Host a party')
    await press(335,572)
    await screen('Pick a game')
    await tv.waitForTimeout(700)
    const used = new Set<string>()
    for (const [index,title] of ['Copycats','Front Page Faces','Noise Complaint'].entries()) {
      const gameSlug=title.toLowerCase().replaceAll(' ','-')
      // Run one game at a time, for example SOFA_GAME=copycats, to split the suite.
      if(process.env.SOFA_GAME && process.env.SOFA_GAME!==gameSlug) continue
      await screen('Pick a game')
      await tv.waitForTimeout(650)
      await press(307+493*index,480)
      await screen(title+'. Play')
      await tv.waitForTimeout(500)
      await press(790,408)
      const code=(await screen(title+', ready')).split(', ')[2]
      assert.match(code,/^[A-Z2-9]{6}$/)
      assert.ok(!used.has(code))
      used.add(code)
      await Promise.all(family.map(async (p,i)=>{
        await p.goto(origin+'phone.html#'+code)
        await p.fill('#name', names[i])
      }))
      if(!index) await snap(family[0],'family-picker')
      // Two people tap the same portrait before either sees the updated roster.
      await Promise.all(family.slice(0,2).map(p=>p.locator('#cast button').first().evaluate(b=>(b as HTMLButtonElement).click())))
      await screen('1 / 10 joined')
      await Promise.all(family.slice(0,2).map(p=>p.locator('#profile:visible, #cast button:first-child:disabled').waitFor()))
      const missed=await family[0].locator('#profile').isVisible()?family[1]:family[0]
      if(index===0) await missed.locator('#cast button').filter({hasText:'Mochi'}).tap()
      else await missed.locator('#cast button').nth(1).tap()
      await screen('2 / 10 joined')
      await Promise.all(family.slice(2).map((p,i)=>index===0?
        p.locator('#cast button').filter({hasText:['Butternut','Oregeno'][i]}).tap():
        p.locator('#cast button').nth(2+i).tap()))
      await screen('4 / 10 joined')
      await Promise.all(family.map(async p=>{
        await p.locator('#players li').nth(3).waitFor()
        const sams=await p.locator('#players li').filter({hasText:'Sam · '}).allTextContents()
        assert.equal(new Set(sams).size,2)
        assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        if(index===0) await p.locator('#reactions button').first().tap()
      }))
      console.log(title+' joined with four phones.')
      await snap(tv,gameSlug+'-lobby')
      await press(884,701)
      await tv.locator('#partyRound[data-phase=guide]').waitFor()
      assert.ok(await tv.locator('#partyRound article').count()>=3)
      await tv.waitForTimeout(900)
      await snap(tv,gameSlug+'-guide')
      await tv.click('#next')
      const rounds=index===0?[gameSlug,'drawing','snack','meter']:[gameSlug]
      for(const slug of rounds) {
        const prompts=await Promise.all(family.map(async (p,i)=>{
          const round=p.locator('#round[data-phase="write"]')
          await round.waitFor()
          if(slug==='drawing') {
            const canvas=round.locator('canvas')
            await canvas.scrollIntoViewIfNeeded()
            const box=await canvas.boundingBox()
            assert.ok(box)
            const stroke=async (points:number[][])=>{
              for(const [j,[x,y]] of points.entries()){
                await p.mouse.move(box.x+x*box.width,box.y+y*box.height,{steps:2})
                if(!j) await p.mouse.down()
              }
              await p.mouse.up()
            }
            await round.locator('[data-ink]').nth(i).tap()
            // Each player sketches a different fish, with fins and a dot for the eye.
            const fin=.13+i*.04
            await stroke([[.24,.5],[.43,fin],[.67,fin+.04],[.88,.5],[.65,.8],[.45,.84],[.24,.5],[.08,.2],[.08,.78],[.24,.5]])
            await stroke([[.7,.43]])
            await stroke([[.44,.53],[.39,.37],[.56,.52],[.44,.53]])
            if(i===1) await stroke([[.49,.14],[.34,.05],[.38,.2]])
          } else if(slug==='snack') {
            const snacks=round.locator('[data-snack]')
            await snacks.nth(i%2).tap()
            await snacks.nth(2+i%2).tap()
          } else if(slug==='meter') {
            const meter=round.locator('input[type=range]')
            await meter.press('Home')
            for(let n=0;n<=i;n++) await meter.press('ArrowRight')
          } else if(index===0) await round.locator('form input').fill(['Can opener','A rustling bag','My bowl','A spoon clinking'][i])
          if(index===1) {
            if(i===0) await round.locator('input[type=file]:not([capture])').setInputFiles('games/copycats/art/cover.png')
            else await round.locator('[data-mask]').nth(i).tap()
            await round.locator('[data-print]').waitFor()
          }
          if(index===2) {
            assert.equal(await round.locator('select[data-beat]').count(),4)
            await round.locator('[data-preview]').tap()
          }
          assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),title+' phone overflow')
          return round.locator('h2').last().innerText()
        }))
        if(index===0) {
          assert.equal(new Set(prompts).size,2)
          if(slug===gameSlug) for(const p of family) await p.getByText('Dinner ticket • Keep it secret').waitFor()
          assert.equal(prompts.filter(q=>prompts.filter(x=>x===q).length===1).length,1)
        }
        await snap(family[0],slug+'-compose')
        await snap(tv,slug+'-write')
        const submit=slug==='drawing'?'button:has-text("Send drawing")':
          slug==='copycats'?'form button':index===1?'[data-print]':'[data-submit]'
        await Promise.all(family.map(p=>p.locator('#round '+submit).tap()))
        await family[0].locator('#round[data-sent="true"]').waitFor()
        if(slug===gameSlug) await family[0].reload()
        await family[0].locator('#round[data-sent="true"]').waitFor()
        await tv.click('#next:enabled')
        const votes=await Promise.all(family.map(async p=>{
          const buttons=p.locator('#round[data-phase="vote"] [data-vote]:enabled')
          await buttons.first().waitFor()
          assert.equal(await buttons.count(),3)
          return buttons
        }))
        if(slug==='drawing') assert.equal(await tv.locator('#partyRound main canvas').count(),4)
        if(index===1) await tv.locator('img[src^="data:image/jpeg"]').first().waitFor()
        if(index===2) {
          const play=tv.locator('[data-play]')
          assert.equal(await play.count(),4)
          await play.first().click()
          await play.first().filter({hasText:'■'}).waitFor()
        }
        assert.ok(await tv.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),slug+' TV overflow')
        assert.ok(await tv.locator('#partyRound main').evaluate(m=>m.scrollWidth<=m.clientWidth+1 && m.scrollHeight<=m.clientHeight+1),slug+' clipped TV cards')
        await snap(tv,slug+'-vote')
        await snap(family[1],slug+'-ballot')
        await Promise.all(votes.map(v=>v.first().tap()))
        await tv.click('#next:enabled')
        await tv.locator('#result').waitFor()
        const result=await tv.locator('#result').innerText()
        assert.match(result,index===0?/caught|fooled/:/wins!|tie!/)
        await Promise.all(family.map(async p=>{
          await p.locator('#roundResult').waitFor()
          assert.ok(result.includes(await p.locator('#roundResult').innerText()))
        }))
        await snap(tv,slug+'-result')
        await snap(family[0],slug+'-phone-result')
        console.log(slug+' votes and results passed.')
        await Promise.all(family.map(p=>p.locator('#roundScore').filter({hasText:/points? • \d/}).waitFor()))
        await tv.click('#next')
        if(slug==='meter') {
          await tv.locator('#champion').waitFor()
          await tv.waitForTimeout(2200)
          await snap(tv,'final')
          await tv.click('#next')
        }
        await Promise.all(family.map(p=>p.locator('#round[data-phase="write"][data-sent="false"]').waitFor()))
      }
      await tv.click('#return')
      await tv.click('#return')
      await screen('4 / 10 joined')
      await press(166,80)
      await press(945,575)
      await screen('Pick a game')
      console.log(title+' submissions, voting, results and room closure passed.')
    }
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
