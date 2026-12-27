import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { makeHost } from '../tools/serve'
import { launch } from './launch'
import { cardAt } from './shelf'

async function run(){
  const server=makeHost(false)
  server.listen(0)
  await once(server,'listening')
  const peer=!!process.env.SOFA_PEER
  const browser=await launch('--host-resolver-rules=MAP *.local 127.0.0.1',...process.env.SOFA_GPU?[]:['--disable-webgl'])
  try {
    const page=await browser.newPage({viewport:{width:1800,height:1000}})
    page.setDefaultTimeout(30000)
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.message))
    // Headless Chromium has no installed voices. Exercise the local-only queue with a test voice.
    const heard:string[]=[],samples=new Set<string>()
    await page.exposeFunction('hearLocal',(line:string)=>heard.push(line))
    await page.addInitScript(`(()=>{
      const meters=[],connect=AudioNode.prototype.connect
      AudioNode.prototype.connect=function(...args){
        if(args[0] instanceof AudioDestinationNode){
          const meter=this.context.createAnalyser()
          meters.push(meter)
          Reflect.apply(connect,this,[meter])
        }
        return Reflect.apply(connect,this,args)
      }
      window.hasSound=()=>meters.some(m=>{
        const data=new Float32Array(2048)
        m.getFloatTimeDomainData(data)
        return data.some(v=>Math.abs(v)>.001)
      })
      let timer
      Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class{constructor(text){this.text=text}}})
      Object.defineProperty(window,'speechSynthesis',{value:{
        getVoices:()=>[{lang:'en-US',localService:false},{lang:'en-GB',localService:true}],
        speak(u){
          if(!u.voice.localService)throw Error('remote speech')
          window.hearLocal(u.text)
          queueMicrotask(()=>u.onstart?.())
          timer=setTimeout(()=>u.onend?.(),400)
        },
        cancel(){clearTimeout(timer)}
      }})
    })()`)
    page.on('response',r=>{
      const path=new URL(r.url()).pathname
      if(path.includes('/audio/') && r.status()>=400)errors.push(path)
      if(r.ok() && path.endsWith('.mp3'))samples.add(path.split('/').at(-2)!)
    })
    const base='http://localhost:'+(server.address() as AddressInfo).port+'/'
    await page.goto(base+(peer?'':'practice.html'))
    const tv=peer?page:page.frameLocator('#tv')
    const devices=peer?await Promise.all([1,2,3,4].map(()=>browser.newPage({viewport:{width:390,height:780},hasTouch:true}))):[]
    devices.forEach(p=>p.on('pageerror',e=>errors.push(e.message)))
    const phones=peer?devices:[1,2,3,4].map(i=>page.frameLocator('#phone'+i))
    const screen=(label:string)=>tv.locator('#stage canvas[aria-label*="'+label+'"]').waitFor()
    async function snap(name:string){
      if(process.env.SOFA_PREVIEW)await page.screenshot({path:path.join(process.env.SOFA_PREVIEW,'wild-'+name+'.png'),fullPage:true})
    }
    async function press(x:number,y:number){
      await page.waitForTimeout(750)
      const box=await page.locator(peer?'#stage canvas':'#tv').boundingBox()
      assert.ok(box)
      await page.mouse.click(box.x+x*box.width/1600,box.y+y*box.height/900)
      await page.mouse.move(1,1)
    }
    await screen('Host a party')
    await press(335,572)
    await screen('Pick a game')
    await press(...cardAt('Wild Cards'))
    await screen('Wild Cards. Play')
    const display=peer?page.mainFrame():await (await page.locator('#tv').elementHandle()).contentFrame()
    assert.ok(display)
    await page.waitForTimeout(2000)
    await display.waitForFunction('window.hasSound()')
    await snap('title')
    await press(312,570)
    await screen('Wild Cards, ready')
    if(peer){
      const code=(await page.locator('#stage canvas').getAttribute('aria-label'))!.split(', ')[2]
      const {origin}=await (await fetch(base+'discovery')).json()
      await Promise.all(devices.map(p=>p.goto(origin+'phone.html#'+code)))
    }
    for(const [i,p] of phones.entries()){
      await p.locator('#name').fill(['Gran','Pip','Dad','Kim'][i])
      await p.locator('#cast button').nth(i).click()
      await screen((i+1)+' / 10 joined')
    }
    await snap('lobby')
    const next=phones[0].locator('#hostNext:enabled')
    await next.filter({hasText:'Start round'}).click()
    await tv.locator('#partyRound[data-phase=guide]').waitFor()
    await tv.locator('#partyRound article.telling').first().waitFor()
    await next.filter({hasText:'Let’s play!'}).click()
    for(const [round,count] of [4,8,1].entries()){
      await tv.locator('#partyRound:is([data-step=write],[data-step=encore]) #countdown').waitFor()
      await display.waitForFunction('window.hasSound()')
      await snap('write-'+round)
      for(const [i,p] of phones.entries()){
        for(let j=0;j<(round===2?1:2);j++){
          const input=p.locator('#roundBody textarea')
          await input.focus()
          await input.fill(['A goose with a clipboard','Three raccoons in a coat','An ice cream spy','A very small horse'][i]+' '+(j+1))
          assert.ok(await input.inputValue(),'answer field on phone '+(i+1))
          await p.locator('[data-send]').click()
          if(peer && !i && !round && !j){
            await page.waitForTimeout(500)
            await devices[0].reload()
            await p.locator('#roundBody strong').filter({hasText:'Card 2 of 2'}).waitFor()
          }
        }
        await p.locator('#round[data-sent=true]').waitFor()
      }
      for(let i=0;i<count;i++){
        await tv.locator('#partyRound:is([data-step=vote],[data-step=finale]) > strong').filter({hasText:'Vote '+(i+1)+' of '+count}).waitFor()
        await tv.locator('#partyRound[data-phase=step] #countdown').waitFor()
        const expected=round===2?4:2
        const deadline=Date.now()+8000
        while((await Promise.all(phones.map(p=>p.locator('[data-pick]:enabled').count()))).filter(Boolean).length!==expected){
          assert.ok(Date.now()<deadline,'Eligible voters did not receive their ballots')
          await page.waitForTimeout(80)
        }
        if(i<2)await snap('vote-'+round+'-'+i)
        let voted=0
        for(const p of phones){
          const buttons=p.locator('[data-pick]:enabled')
          if(!await buttons.count())continue
          assert.equal(await buttons.count(),round===2?3:2)
          await buttons.first().click()
          voted++
        }
        assert.equal(voted,expected)
        if(round===0 || round===1 && i%2===1){
          await tv.locator('#partyRound[data-phase=reveal] .cards b').first().waitFor()
          if(i<2)await snap('reveal-'+round)
        }
      }
      await tv.locator('#partyRound[data-phase=result]').waitFor()
      await snap('result-'+round)
      console.log('Wild Cards round',round+1,'passed',count,'ballots')
    }
    await tv.locator('#partyRound[data-phase=final]').waitFor()
    for(const id of ['piano','trumpet','guitar-electric','contrabass'])assert.ok(samples.has(id),id)
    assert.ok(heard.some(t=>t.includes('Welcome to Wild Cards')))
    assert.ok(heard.some(t=>['Plot twist!','New question!','Flip it!'].includes(t)))
    assert.ok(heard.some(t=>t.includes('Big One')))
    assert.ok(heard.every(t=>!t.includes('clipboard')))
    console.log('TV audio detected, four instruments loaded, local speech calls:',heard.length)
    assert.deepEqual(errors,[])
  }finally{
    await browser.close()
    server.close()
  }
}

run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
