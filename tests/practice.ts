import { launch } from './launch'
import { cardAt } from './shelf'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { makeHost } from '../tools/serve'

async function run() {
  const server = makeHost(false)
  server.listen(0)
  await once(server,'listening')
  const base = 'http://localhost:'+(server.address() as AddressInfo).port+'/'
  // Canvas rendering keeps five frames bearable without a graphics chip.
  const browser = await launch(...process.env.SOFA_GPU ? [] : ['--disable-webgl'])
  try {
    const page = await browser.newPage({viewport:{width:1800,height:1000}})
    page.setDefaultTimeout(25000)
    const errors:string[] = []
    const samples = new Set<string>()
    page.on('pageerror', e=>errors.push(e.message))
    page.on('response', r=>{
      const file = new URL(r.url()).pathname
      if (r.status()>=400 && file !== '/favicon.ico') errors.push(r.status()+' '+file)
      const sample = file.match(/\/audio\/([^/]+)\/[^/]+\.mp3$/)
      if (sample && r.ok() && !r.frame().url().includes('phone.html')) samples.add(sample[1])
    })
    // Measure the signal entering the TV speakers, including the mixer's mute.
    await page.addInitScript(`(()=>{
      const original=AudioNode.prototype.connect
      const meters=[]
      AudioNode.prototype.connect=function(...args){
        const target=args[0]
        if(target instanceof AudioDestinationNode){
          const meter=this.context.createAnalyser()
          meters.push(meter)
          Reflect.apply(original,this,[meter])
        }
        return Reflect.apply(original,this,args)
      }
      Object.assign(window,{playing:()=>{
        const data=new Float32Array(2048)
        return meters.some(m=>{m.getFloatTimeDomainData(data);return data.some(v=>Math.abs(v)>.001)})
      }})
    })()`)
    await page.goto(base+'practice.html')
    const tv = page.frameLocator('#tv')
    async function music(){
      await page.waitForTimeout(1800)
      const frame=await (await page.locator('#tv').elementHandle()).contentFrame()
      assert.ok(frame)
      await frame.waitForFunction('window.playing()',{},{timeout:12000})
    }
    const phones = [1,2,3,4].map(i=>page.frameLocator('#phone'+i))
    const screen = async (label:string)=>{
      const canvas = tv.locator('#stage canvas[aria-label*="'+label+'"]')
      await canvas.waitFor()
      return (await canvas.getAttribute('aria-label'))!
    }
    async function press(x:number,y:number) {
      // The iframe scales its entire 1280x720 viewport using CSS.
      const frame = page.locator('#tv')
      await frame.scrollIntoViewIfNeeded()
      const rect = await frame.boundingBox()
      assert.ok(rect)
      await page.mouse.click(rect.x+x*rect.width/1600,rect.y+y*rect.height/900)
      await page.mouse.move(1,1)
      await page.waitForTimeout(300)
    }
    async function enter(index:number,title:string) {
      await screen('Pick a game')
      await page.waitForTimeout(700)
      await press(...cardAt(title))
      await screen(title+'. Play')
      await page.waitForTimeout(600)
      await press(790,408)
      const code = (await screen(title+', ready')).split(', ')[2]
      assert.match(code,/^[A-Z2-9]{6}$/)
      await page.locator('#room').filter({hasText:code}).waitFor()
      await Promise.all(phones.map(async phone=>{
        await phone.locator('#code').filter({hasText:code}).waitFor()
        await phone.locator('#cast button').first().waitFor()
        assert.equal(await phone.locator('body').evaluate(()=>location.origin),base.slice(0,-1))
        assert.equal(await phone.locator('#profile').isVisible(),false)
      }))
      return code
    }
    await screen('Host a party')
    await press(335,572)
    const first = await enter(0,'Copycats')
    await music()
    assert.equal(await page.locator('iframe').count(),5)
    const names = ['Kim','Robin','Ash','Max']
    for (const [i,phone] of phones.entries()) {
      await phone.locator('#name').fill(names[i])
      await phone.locator('#cast button').nth(i).click()
      await screen((i+1)+' / 10 joined')
      await phone.locator('#badge').filter({hasText:'Seat '+(i+1)}).waitFor()
    }
    for (const phone of phones) {
      const list = phone.locator('#players li')
      await list.nth(3).waitFor()
      const roster = await list.allTextContents()
      assert.equal(roster.length,4)
      names.forEach((name,i)=>assert.ok(roster[i].startsWith(name)))
    }
    if (process.env.SOFA_PREVIEW) await page.screenshot({path:path.join(process.env.SOFA_PREVIEW,'practice.png'),fullPage:true})
    // The first phone starts the game and closes the rules. Nobody else gets the buttons.
    for (const [i,phone] of phones.entries()) assert.equal(await phone.locator('#hostBar').isVisible(),i===0)
    await phones[0].locator('#hostNext:enabled').filter({hasText:'Start round'}).click()
    await tv.locator('#partyRound[data-phase=guide]').waitFor()
    await phones[0].locator('#hostNext:enabled').filter({hasText:'Let’s play!'}).click()
    async function tvControl(selector:string){
      await tv.locator('#tvMenu').click()
      await tv.locator(selector).click()
    }
    await tv.locator('#tvMenu').waitFor()
    assert.equal(await tv.locator('#tvControls').isVisible(),false)
    await tv.locator('#tvMenu').press('Escape')
    await tv.locator('#tvControls').waitFor()
    await page.keyboard.press('Escape')
    await tv.locator('#tvControls').waitFor({state:'hidden'})
    await phones[0].locator('#hostMute:enabled').click()
    await phones[0].locator('#hostMute').filter({hasText:'Unmute TV'}).waitFor()
    await phones[0].locator('#hostMute:enabled').click()
    await phones[0].locator('#hostMute').filter({hasText:'Mute TV'}).waitFor()
    await tvControl('#pause')
    /** Let the TV finish its moment and hand over to the phones. */
    async function release() {
      await Promise.all(phones.map(p=>p.locator('#round[data-phase=wait]').waitFor()))
      await tvControl('#next')
    }
    await release()
    await music()
    const clock=tv.locator('#countdown')
    assert.match(await clock.innerText(),/0:30/)
    const extend=phones[0].locator('#moreTime:enabled')
    await extend.click()
    await clock.filter({hasText:'0:45'}).waitFor()
    await extend.click()
    await clock.filter({hasText:'1:00'}).waitFor()
    await phones[2].locator('#phoneTimer').filter({hasText:'1:00'}).waitFor()
    assert.equal(await phones[2].locator('#moreTime').isVisible(),false)
    const questions = await Promise.all(phones.map(p=>p.locator('#roundBody h2').innerText()))
    assert.equal(new Set(questions).size,2)
    assert.equal(questions.filter(q=>questions.indexOf(q)===questions.lastIndexOf(q)).length,1)
    for (const [i,phone] of phones.slice(0,3).entries()) {
      await phone.locator('#round form input').fill(['Can opener','Rustling bag','Tuna','Dinner bell'][i])
      await phone.locator('#round form button').click()
      await phone.locator('#round[data-sent="true"]').waitFor()
    }
    // Move just the TV's monotonic deadline forward. Keep actual browser scheduling.
    const jump=async(ms:number)=>tv.locator('body').evaluate((_,delta)=>{
      const now=performance.now.bind(performance)
      performance.now=()=>now()+delta
    },ms)
    await tvControl('#pause')
    await jump(50000)
    await tv.locator('#countdown.urgent').waitFor()
    await phones[3].locator('#phoneTimer.urgent').waitFor()
    await jump(11000)
    await phones[3].locator('#roundHeading').filter({hasText:'Auto entry'}).waitFor()
    await tvControl('#pause')
    // A reload must reattach only this controller, even though all frames share sessionStorage.
    const reloaded = phones[1]
    await page.locator('[data-focus="2"]').click()
    await page.locator('#phone1').waitFor({state:'hidden'})
    const controller = await (await page.locator('#phone2').elementHandle()).contentFrame()
    assert.ok(controller)
    const navigation = page.waitForEvent('framenavigated', frame=>frame===controller)
    await controller.evaluate(()=>location.reload())
    await navigation
    await reloaded.locator('#round[data-sent="true"]').waitFor()
    await page.locator('[data-focus="all"]').click()
    await page.locator('#phone1').waitFor()
    await tvControl('#next:enabled')
    await release()
    await music()
    for (const [i,phone] of phones.entries()) {
      const votes = phone.locator('#round[data-phase="vote"] [data-vote]')
      await votes.first().waitFor()
      assert.deepEqual(await votes.evaluateAll(items=>items.map(el=>el.getAttribute('data-vote')).sort()),
        ['1','2','3','4'].filter(n=>Number(n)!==i+1))
      await votes.first().click()
    }
    await tvControl('#next:enabled')
    await release()
    await music()
    await tv.locator('[data-seat="4"] small').filter({hasText:'Auto'}).waitFor()
    const result = await tv.locator('#result').innerText()
    assert.match(result,/caught|fooled/)
    for (const phone of phones) assert.ok(result.includes(await phone.locator('#roundResult:visible').innerText()))
    for (const instrument of ['contrabass','trumpet','saxophone','piano','guitar-electric'])
      assert.ok(samples.has(instrument),'Missing instrument '+instrument+' from '+[...samples].join(', '))
    console.log('Practice verified four controllers, distinct seats, restored submission, votes, results and score samples.')
    // A match in progress asks before it is thrown away.
    await tvControl('#return')
    await tv.locator('#return').filter({hasText:'End this game?'}).click()
    await tv.locator('#partyRound').waitFor({state:'detached'})
    await screen('4 / 10 joined')
    await press(166,80)
    await press(945,575)
    const next = await enter(1,'Front Page Faces')
    assert.notEqual(next,first)
    await screen('0 / 10 joined')
    assert.deepEqual(errors,[])
    console.log('Practice opened a fresh game on all four controllers without scanning or manual entry.')
  } finally {
    await browser.close()
    server.close()
  }
}

run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
