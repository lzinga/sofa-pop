import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import type { Page } from 'playwright'
import { makeHost } from '../tools/serve'
import { launch } from './launch'
import { cardAt } from './shelf'
import { patterns } from '../src/extras/vibration'

/** One round of Sketchy Business on a TV and real phone pages. SOFA_PLAYERS sets the table size, 4 by default. */
async function run() {
  const size=Number(process.env.SOFA_PLAYERS) || 4
  const server=makeHost(false)
  server.listen(0)
  await once(server,'listening')
  const base='http://localhost:'+(server.address() as AddressInfo).port+'/'
  const {origin}=await (await fetch(base+'discovery')).json()
  const browser=await launch('--host-resolver-rules=MAP *.local 127.0.0.1')
  const errors:string[]=[]
  try {
    const tv=await browser.newPage({viewport:{width:1280,height:720}})
    tv.on('pageerror',e=>errors.push(e.message))
    // The test can move the clock of the TV forward instead of waiting for a deadline.
    await tv.addInitScript(()=>{
      const now=performance.now.bind(performance)
      performance.now=()=>now()+((window as any).skip ?? 0)
    })
    const began=Date.now(), mark=(what:string)=>{if(process.env.SOFA_VERBOSE)console.log(((Date.now()-began)/1000).toFixed(1),what)}
    const snap=async(p:Page,name:string)=>{
      if(process.env.SOFA_PREVIEW) await p.screenshot({path:path.join(process.env.SOFA_PREVIEW,'sketchy-'+size+'-'+name+'.png')})
    }
    const screen=async(name:string)=>{
      const canvas=tv.locator('canvas[aria-label*="'+name+'"]')
      await canvas.waitFor()
      return (await canvas.getAttribute('aria-label'))!
    }
    const press=async(x:number,y:number)=>{
      await tv.mouse.click(x*.8,y*.8)
      await tv.mouse.move(4,4)
      await tv.waitForTimeout(700)
    }
    await tv.goto(base)
    await screen('Host a party')
    await press(335,572)
    await screen('Pick a game')
    await tv.waitForTimeout(900)
    await snap(tv,'shelf')
    await press(...cardAt('Sketchy Business'))
    await screen('Sketchy Business. Play')
    await snap(tv,'title')
    await press(790,408)
    const code=(await screen('Sketchy Business, ready')).split(', ')[2]
    const phones:Page[]=[]
    await Promise.all(Array.from({length:size},async(_,i)=>{
      const p=phones[i]=await browser.newPage({viewport:{width:360,height:680},isMobile:true,hasTouch:true})
      p.on('pageerror',e=>errors.push(e.message))
      // As text, because the compiler adds a helper to functions that the page does not have.
      await p.addInitScript("window.felt=[];Object.defineProperty(navigator,'vibrate',{value(p){felt.push(String(p));return true}})")
      await p.goto(origin+'phone.html#'+code)
      await p.fill('#name',['Dad','Nana Josephine','Sam','Kiddo','Uncle Bartholomew','Zoe','Max','Aunt Philippa'][i])
    }))
    // Seats are numbered in this order, and the first one in is the host.
    for(const [i,p] of phones.entries()) {
      await p.locator('#cast button').nth(i).tap()
      await p.locator('#profile').waitFor()
    }
    await snap(tv,'lobby')
    const tidy=async(p:Page)=>assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'phone overflow')
    // Vibration: once per moment, and only if the player wants it.
    const felt=(p:Page,...moments:(keyof typeof patterns)[])=>
      p.waitForFunction(want=>(window as any).felt.join()===want,moments.map(m=>patterns[m]).join())
    const toggle=phones[2].locator('[data-extra=vibration]')
    await felt(phones[2],'join')
    await snap(phones[2],'phone-lobby')
    await toggle.tap()
    assert.equal(await toggle.innerText(),'Vibration off')
    await tidy(phones[2])
    const root=tv.locator('#partyRound')
    const phase=(name:string)=>tv.locator('#partyRound[data-phase='+name+']').waitFor()
    const next=async()=>{
      await tv.waitForTimeout(650)
      await root.locator('#next').evaluate((b:HTMLButtonElement)=>b.click())
    }
    const fits=async(name:string)=>{
      const out=await root.evaluate(el=>[...el.querySelectorAll('h1,main,main article,main li,.easel,#coach,#progress')]
        .filter(e=>{const b=e.getBoundingClientRect();return b.width>0 && (b.top<-1 || b.left<-1 || b.bottom>innerHeight+1 || b.right>innerWidth+1)}).map(e=>e.tagName+' '+e.textContent?.slice(0,30)))
      assert.deepEqual(out,[],name+' fits the TV')
      await snap(tv,name)
      mark(name)
    }
    await phones[0].locator('#hostNext:enabled').tap()
    await phase('guide')
    await snap(tv,'guide')
    await next()
    await phase('brief')
    await phones[1].getByText('Look at the TV!').waitFor()
    await fits('brief')
    await next()
    await phase('step')

    // Everybody draws. The last player never presses Send.
    const real:string[]=[]
    await Promise.all(phones.map(async(p,i)=>{
      const pad=p.locator('[data-draw]'), box=(await (await pad.elementHandle())!.boundingBox())!
      real[i]=(await p.locator('#roundBody h2').innerText()).replace('Draw: ','')
      await p.locator('[data-ink]').nth(i%5).tap()
      const at=(x:number,y:number)=>p.mouse.move(box.x+x*box.width,box.y+y*box.height,{steps:3})
      await at(.2,.5);await p.mouse.down()
      for(const [x,y] of [[.3,.2],[.5,.15+i*.05],[.7,.2],[.8,.5],[.6,.8],[.4,.8],[.2,.5]]) await at(x,y)
      await p.mouse.up()
      await tidy(p)
      if(!i) await snap(p,'phone-draw')
      if(i<size-1) {
        await p.locator('[data-send-drawing]').tap()
        await p.locator('#round[data-sent=true]').waitFor()
      }
    }))
    assert.equal(new Set(real).size,size,'everybody has a phrase of their own')
    for(const text of real) assert.ok(!(await root.innerText()).includes(text))
    await fits('draw')
    await felt(phones[0],'join','question','sent')
    await felt(phones.at(-1)!,'join','question')
    await felt(phones[2],'join')
    await tv.evaluate(()=>{(window as any).skip=80000})
    await phones.at(-1)!.getByText('Time’s up!').waitFor()

    // The first drawing waits for the TV. The others press the button, like an impatient host.
    const hurry=async()=>{ if(turns) await next() }
    let turns=0
    while(turns<size) {
      await tv.locator('.easel').waitFor()
      const lines=tv.locator('.easel canvas')
      assert.equal(await lines.count(),1)
      const artist=Number((await tv.locator('figcaption').innerText()).match(/#(\d+)/)![1])-1
      const others=phones.filter((_,i)=>i!==artist)
      if(artist===size-1) {
        // A fallback scribble uses one long line of at least 60 points. This one is the player's own.
        assert.ok(await lines.evaluate((c:HTMLCanvasElement)=>{
          const d=c.getContext('2d')!.getImageData(Math.round(c.width*.16),Math.round(c.height*.4),Math.round(c.width*.08),Math.round(c.height*.2)).data
          return d.some((v,k)=>k%4===3 && v>0)
        }),'the unfinished drawing counts')
      }
      await hurry()
      await others[0].locator('#roundBody input').waitFor()
      await phones[artist].getByText('Look at the TV!').waitFor()
      if(!turns) {
        // A reload in the middle of a step brings the same question back.
        await others[1].reload()
        await others[1].locator('#roundBody input').waitFor()
        await others[0].fill('#roundBody input',real[artist].toUpperCase())
        await others[0].locator('#roundBody form button').tap()
        await others[0].getByText('That’s the real title! Make up a different one.').waitFor()
        if(others[0]===phones[0]) await felt(phones[0],'join','question','sent','question','refused')
        await snap(others[0],'phone-fake')
      }
      if(!turns) await fits('fake')
      await Promise.all(others.map(async(p,i)=>{
        await p.fill('#roundBody input',size>4?'Player '+i+' tells a long and winding lie':'Fake number '+i)
        await p.locator('#roundBody form button').tap()
      }))
      await hurry()
      await tv.locator('.titles').waitFor()
      const titles=await tv.locator('.titles li').count()
      assert.equal(titles,Math.max(5,size))
      await hurry()
      await others[0].locator('[data-pick]').first().waitFor()
      if(!turns) {
        await fits('pick')
        await snap(others[0],'phone-pick')
      }
      await Promise.all(others.map(async(p,i)=>{
        await p.locator('[data-pick]').first().waitFor()
        assert.equal(await p.locator('[data-pick]').count(),titles-1,'not your own title')
        await tidy(p)
        const options=await p.locator('[data-pick]').allInnerTexts()
        const right=options.findIndex(t=>t.toLowerCase().endsWith(real[artist]))
        assert.ok(right>=0)
        await p.locator('[data-pick]').nth(i%2?right:(right+1)%options.length).tap()
      }))
      await hurry()
      await phase('reveal')
      assert.equal((await tv.locator('.titles .real').innerText()).toLowerCase().includes(real[artist]),true)
      if(!turns) await fits('reveal')
      turns++
      await next()
      // The next drawing also has an easel, so wait until this one is gone.
      await tv.locator('#partyRound:not([data-phase=reveal])').waitFor()
      mark('turn '+turns)
    }
    await phase('result')
    await fits('result')
    assert.equal(await root.locator('main canvas').count(),size)
    await phones[1].locator('#roundScore:not([hidden])').waitFor()
    await snap(phones[1],'phone-result')
    await next()
    await phase(size>6?'final':'brief')
    if(size>6) await tv.waitForTimeout(2500)
    await fits(size>6?'final':'round-two')
    assert.deepEqual(errors,[])
    console.log('Sketchy Business played a round with '+size+' phones.')
  } finally {
    await browser.close()
    server.close()
  }
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
