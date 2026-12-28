import { launch } from './launch'
import { menuOf } from './menu'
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
    // The announcer: what was said, whether it ever talked over a story, and how loud the speakers were.
    await tv.addInitScript(`(()=>{
      const said=[],clashes=[],levels={voice:[],band:[]},meters=[],original=AudioNode.prototype.connect
      AudioNode.prototype.connect=function(...args){
        if(args[0] instanceof AudioDestinationNode){
          const meter=this.context.createAnalyser()
          meters.push(meter)
          Reflect.apply(original,this,[meter])
        }
        return Reflect.apply(original,this,args)
      }
      Object.assign(window,{announcer:{said,clashes,levels}})
      addEventListener('DOMContentLoaded',()=>{
        let last
        new MutationObserver(()=>{
          const now=document.body.dataset.saying, round=document.querySelector('#partyRound')
          if(now!==last && now) said.push(now+' @'+(round?round.dataset.phase:'lobby'))
          last=now
          if(now && document.querySelector('#partyRound article.playing')) clashes.push(now)
        }).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class','data-saying']})
        const data=new Float32Array(2048)
        setInterval(()=>{
          const sum=meters.reduce((s,m)=>{m.getFloatTimeDomainData(data);return s+data.reduce((a,v)=>a+v*v,0)/2048},0)
          if(sum>1e-7) levels[document.body.dataset.saying?'voice':'band'].push(sum)
        },100)
      })
    })()`)
    const spoken=/\/(?:shared|copycats|front-page-faces|noise-complaint)-[^/]+\.mp3$/
    // Reading a Copycats question before the vote would give it away.
    const early:string[]=[]
    tv.on('request',r=>{ if(/copycats-prompt-/.test(r.url())) void tv.locator('#partyRound').evaluate(el=>el.dataset.step ?? el.dataset.phase).then(p=>{ if(p!=='vote' && p!=='result') early.push(r.url()+' '+p) },()=>{}) })
    const {screen,press}=menuOf(tv)
    const names=['Dad','Nana','Sam','Sam']
    const family=await Promise.all(names.map(async (_,i)=>track(await browser.newPage({
      viewport:{width:[390,320,360,412][i],height:680},isMobile:true,hasTouch:true
    }))))
    const overheard:string[]=[]
    for(const p of family) p.on('request',r=>{ if(r.url().includes('/noise-complaint/audio/ui/') || spoken.test(new URL(r.url()).pathname) || r.url().includes('announcer')) overheard.push(r.url()) })

    async function snap(page:Page,file:string) {
      if(process.env.SOFA_PREVIEW) await page.screenshot({
        path:path.join(process.env.SOFA_PREVIEW,file+'.png'),fullPage:true
      })
    }
    await tv.goto(base)
    await screen('Host a party')
    await press('Host a party')
    await screen('Pick a game')
    // The first player in. Copycats runs entirely from this phone, the other games from the TV.
    let boss=family[0], remote=false
    const control=async (selector:string)=>{
      if(await tv.locator('#tvControls[hidden]').count())await tv.click('#tvMenu')
      await tv.click(selector)
    }
    const main=()=>remote?boss.locator('#hostNext:enabled').tap():control('#next:enabled')
    const pause=()=>remote?boss.locator('#hostPause:enabled').tap():control('#pause')
    /** Only the first player holds the buttons, and never beside a question. */
    async function bar(visible:boolean) {
      // The early writing screen may already be open when the TV ends its briefing.
      await boss.locator('#hostBar').waitFor({state:visible?'visible':'hidden',timeout:5000})
      for(const p of family) assert.equal(await p.locator('#hostBar').isVisible(),visible && p===boss)
    }
    /** A whole round without touching the TV. The clock moves on, but never without a missing player. */
    async function clockwork() {
      const began=Date.now()
      await tv.evaluate(()=>{
        const played=new Set<string>()
        Object.assign(window,{played})
        new MutationObserver(()=>{
          const seat=document.querySelector<HTMLElement>('#partyRound article.playing')?.dataset.seat
          if(seat) played.add(seat)
        }).observe(document.body,{subtree:true,attributes:true,attributeFilter:['class']})
      })
      await pause()
      const all=(selector:string)=>Promise.all(family.map(p=>p.locator(selector).tap({timeout:60000})))
      await all('#round [data-mix]')
      await all('#round [data-submit]')
      await all('#round[data-step=vote] [data-pick]:enabled >> nth=0')
      assert.equal(await tv.evaluate(()=>(window as unknown as {played:Set<string>}).played.size),4,'Every story plays before the vote')
      await tv.locator('#result').waitFor()
      await family[0].locator('#round[data-phase=result]').waitFor()
      // The winner takes a bow inside the six-second result.
      await tv.locator('.stage').waitFor({timeout:6000})
      await tv.waitForTimeout(3400)
      await snap(tv,'noise-complaint-encore')
      assert.match(await tv.locator('#next').innerText(),/^Next round/)
      await tv.locator('.stage').waitFor({state:'detached'})
      assert.ok(await tv.locator('article.winner').isVisible(),'The scores come back after the encore')
      const seat=boss.url(), next=family.find(p=>p!==boss)!
      await boss.goto('about:blank')
      await tv.locator('strong.waiting').filter({hasText:'Wake your phone, or open the link again'}).waitFor()
      // The next player in the room takes over after about ten seconds.
      assert.equal(await next.locator('#hostBar').isVisible(),false)
      const heirs=family.filter(p=>p!==boss)
      await tv.waitForTimeout(16000)
      const shown=await Promise.all(heirs.map(p=>p.locator('#hostBar').isVisible()))
      assert.equal(shown.filter(Boolean).length,1,'One stand-in host')
      assert.ok(shown.indexOf(true)===0,'The second player in stands in')
      assert.ok(await tv.locator('#result').isVisible(),'The TV waits for a missing player')
      await boss.goto(seat)
      await boss.locator('#hostBar').waitFor()
      await bar(true)
      await tv.locator('#next').filter({hasText:/\(\d\)/}).waitFor({state:'attached'})
      await tv.locator('#partyRound[data-phase=brief]').waitFor()
      console.log('One round ran on the clock in '+Math.round((Date.now()-began)/1000)+' s and waited for a lost phone.')
    }
    const used = new Set<string>()
    let hosted=false
    for (const [index,title] of ['Copycats','Front Page Faces','Noise Complaint'].entries()) {
      // Copycats votes for a player. The other two have ballots without names.
      const writing='[data-phase=step]:not([data-step=vote])', voting='[data-step=vote]', ballot=index?'[data-pick]':'[data-vote]'
      const gameSlug=title.toLowerCase().replaceAll(' ','-')
      // Run one game at a time, for example SOFA_GAME=copycats, to split the suite.
      if(process.env.SOFA_GAME && process.env.SOFA_GAME!==gameSlug) continue
      await screen('Pick a game')
      await press(title)
      await screen(title+'. Play')
      await press('Play')
      const code=(await screen(title+', ready')).split(', ')[2]
      assert.match(code,/^[A-Z2-9]{6}$/)
      used.add(code)
      assert.equal(used.size,1,'Every game of the evening uses the same room')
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
      // The first host of the evening stays the host in the next games.
      if(!hosted) boss=missed===family[0]?family[1]:family[0]
      hosted=true
      remote=index===0
      await boss.locator('#hostNext:disabled').filter({hasText:'Start round'}).waitFor()
      await boss.locator('#hostWhy').filter({hasText:/more to start/}).waitFor({timeout:3000})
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
      const seats=await Promise.all(family.map(async p=>(await p.locator('#badge').innerText()).match(/[0-9]+/)![0]))
      console.log(title+' joined with four phones.')
      await snap(tv,gameSlug+'-lobby')
      await bar(true)
      await snap(boss,gameSlug+'-host-lobby')
      if(remote) await main()
      else await press('Start round')
      await tv.locator('#partyRound[data-phase=guide]').waitFor()
      assert.ok(await tv.locator('#partyRound article').count()>=3)
      const lead=await tv.locator('#lead').innerText()
      assert.ok(names.some(name=>lead.startsWith(name+', tap')),'The rules say who has the button: '+lead)
      await tv.waitForTimeout(900)
      await snap(tv,gameSlug+'-guide')
      await snap(boss,gameSlug+'-host-guide')
      await main()
      // The host drives with the button. One round below runs on the clock instead.
      await tv.locator('#partyRound[data-phase=brief]').waitFor()
      await pause()
      if(remote) await boss.locator('#hostPause').filter({hasText:'Resume'}).waitFor()
      await tv.locator('#pause').filter({hasText:'Resume'}).waitFor({state:'attached'})
      await tv.locator('strong.paused').filter({hasText:'Paused'}).waitFor()
      /** The TV has the floor: every phone says so and shows nothing else. */
      async function floor(phase:string,name?:string) {
        await tv.locator(phase==='vote'?'#partyRound'+voting:'#partyRound[data-phase='+phase+']').waitFor()
        await Promise.all(family.map(async p=>{
          await p.locator('#round[data-phase=wait]').waitFor()
          assert.equal(await p.locator('#roundHeading').innerText(),'Look at the TV!')
          assert.equal(await p.locator('#roundBody').evaluate(el=>el.childElementCount),0)
          assert.equal(await p.locator('#roundResult:visible,#roundScore:visible').count(),0)
        }))
        if(name) {
          await tv.waitForTimeout(phase==='brief'?2200:0)
          await snap(tv,name)
          if(name===gameSlug+'-brief') await snap(boss,gameSlug+'-host-wait')
        }
        await bar(true)
        await main()
      }
      const rounds=index===0?[gameSlug,'drawing','snack','meter']:[gameSlug]
      for(const slug of rounds) {
        assert.ok(await tv.locator('#brief p').count())
        if(slug===gameSlug)await floor('brief',slug+'-brief')
        else {
          await Promise.all(family.map(p=>p.locator('#round'+writing).waitFor()))
          await main()
        }
        await tv.locator('#coach').waitFor()
        await family[0].locator('#round'+writing).waitFor()
        await boss.locator('#round'+writing).waitFor()
        await bar(false)
        const stories:string[][]=[]
        const prompts=await Promise.all(family.map(async (p,i)=>{
          const round=p.locator('#round'+writing)
          await round.waitFor()
          if(slug==='drawing') {
            const canvas=round.locator('canvas')
            await canvas.scrollIntoViewIfNeeded()
            const box=await canvas.boundingBox()
            assert.ok(box)
            assert.equal(await canvas.evaluate(c=>c.dispatchEvent(new Event('touchstart',{cancelable:true}))),false,'No magnifier while drawing')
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
            if(i===0) {
              await round.locator('input[type=file]:not([capture])').setInputFiles('games/copycats/art/cover.png')
              await round.getByRole('button',{name:'Decorate'}).tap()
            }
            else await round.locator('[data-mask]').nth(i).tap()
            await round.locator('[data-print]').waitFor()
          }
          if(index===2) {
            const beats=round.locator('select[data-beat]')
            const values=()=>beats.evaluateAll(all=>all.map(el=>(el as HTMLSelectElement).value))
            assert.deepEqual(await values(),['','',''])
            const ids=await round.locator('[data-pad]').evaluateAll(all=>all.map(el=>(el as HTMLElement).dataset.pad!))
            assert.ok(await round.locator('[data-submit]').isDisabled())
            const pads=round.locator('[data-pad]')
            assert.equal(await pads.count(),8)
            for(const n of [0,1,2])await pads.nth(n).tap()
            assert.deepEqual(await values(),ids.slice(0,3))
            await round.locator('[data-slot="1"]').tap()
            await pads.nth(2).tap()
            assert.deepEqual(await values(),[ids[2],ids[1],ids[0]])
            if(i===3)await round.locator('[data-mix]').tap()
            stories[i]=await round.locator('[data-slot]').allTextContents()
            if(i===1) {
              await p.reload()
              await pads.first().waitFor()
              assert.deepEqual(await round.locator('[data-slot]').allTextContents(),stories[i],'A reload keeps the beats')
              assert.ok(await round.locator('[data-submit]').isEnabled())
            }
            if(i===2) {
              // On a small phone the button stays in sight, and scrolling down uncovers everything above it.
              const size=p.viewportSize()!
              await p.setViewportSize({width:375,height:553})
              const send=async ()=>(await round.locator('[data-submit]').boundingBox())!
              const first=await send()
              assert.ok(first.y>0 && first.y+first.height<=553,'Send story is in sight')
              await p.evaluate(()=>scrollTo(0,document.body.scrollHeight))
              const tool=(await round.locator('[data-mix]').boundingBox())!, last=await send()
              assert.ok(tool.y+tool.height<=last.y,'Nothing stays under the button')
              await p.evaluate(()=>scrollTo(0,0))
              await p.setViewportSize(size)
            }
            assert.equal(await round.locator('[data-preview]').count(),0)
          }
          assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),title+' phone overflow')
          return round.locator('h2').last().innerText()
        }))
        if(index===0) {
          const roles=await Promise.all(family.map(p=>p.locator('#roundBody [data-note]').innerText()))
          for(const [i,q] of prompts.entries())assert.equal(roles[i],prompts.filter(p=>p===q).length===1?'You’re the copycat':'You’re a regular cat')
          assert.equal(new Set(prompts).size,2)
          assert.equal(prompts.filter(q=>prompts.filter(x=>x===q).length===1).length,1)
        }
        await snap(family[0],slug+'-compose')
        await snap(tv,slug+'-write')
        const submit=slug==='drawing'?'button:has-text("Send drawing")':
          slug==='copycats'?'form button':index===1?'[data-print]':'[data-submit]'
        await Promise.all(family.map(p=>p.locator('#round '+submit).tap()))
        await boss.locator('#round[data-sent="true"]').waitFor()
        // The host's phone may reload at any time and keeps the buttons.
        if(slug===gameSlug) await boss.reload()
        await boss.locator('#round[data-sent="true"]').waitFor()
        await bar(true)
        // No clock once everybody has answered.
        await boss.locator('#phoneTimer').waitFor({state:'hidden'})
        if(slug===gameSlug) await snap(boss,slug+'-host-sent')
        await main()
        if(index===2) assert.equal(await tv.locator('[data-play]:disabled').count(),4)
        const question=()=>tv.locator('#partyRound h1').innerText()
        if(index===0) {
          const tease=await question()
          assert.ok(prompts.every(p=>!tease.includes(p)),'The question waits for the answers')
          await snap(tv,slug+'-reveal')
        }
        await floor('vote')
        if(index===0) {
          await tv.locator('h1.asked').waitFor()
          await tv.waitForTimeout(600)
          const asked=await question()
          const common=prompts.find(q=>prompts.filter(x=>x===q).length>1)!, odd=prompts.find(q=>q!==common)!
          assert.ok(asked.includes(common) && !asked.includes(odd),'Everybody sees the common question')
        }
        const votes=await Promise.all(family.map(async p=>{
          const buttons=p.locator('#round'+voting+' '+ballot+':enabled')
          await buttons.first().waitFor()
          assert.equal(await buttons.count(),3)
          return buttons
        }))
        if(slug==='drawing') assert.equal(await tv.locator('#partyRound main canvas').count(),4)
        if(index===1){
          await tv.locator('img[src^="data:image/jpeg"]').first().waitFor()
        }
        if(index) {
          // Nobody can tell whose card it is before the votes are in.
          assert.equal(await tv.locator('#partyRound main .portrait').count(),0)
          const label=index===1?/^Edition [1-4]$/:/^Story [1-4]$/
          for(const text of await tv.locator('#partyRound main article header').allInnerTexts()) assert.match(text.trim(),label)
          for(const text of await boss.locator('#round [data-pick]').allInnerTexts()) assert.match(text.split('\n')[0],label)
        }
        if(index===2) {
          assert.equal(new Set(stories.map(s=>s.join())).size,4)
          const shown=await tv.locator('#partyRound').innerText()
          assert.ok(stories.flat().every(name=>!shown.includes(name)),'The sounds stay secret until the votes are in')
          const play=tv.locator('[data-play]')
          assert.equal(await play.count(),4)
          await play.first().click()
          await play.first().filter({hasText:'Stop'}).waitFor()
        }
        assert.ok(await tv.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),slug+' TV overflow')
        // Cards may swing past the edge while they are dealt.
        await tv.waitForFunction(()=>!document.querySelector('#partyRound main')!.getAnimations({subtree:true}).some(a=>a.playState==='running' && a.effect?.getComputedTiming().endTime!==Infinity))
        const clipped=await tv.locator('#partyRound main').evaluate(m=>m.scrollWidth<=m.clientWidth+1 && m.scrollHeight<=m.clientHeight+1?'':
          'cards need '+m.scrollWidth+'x'+m.scrollHeight+' in '+m.clientWidth+'x'+m.clientHeight+', moving: '+
          document.getAnimations().map(a=>(a as CSSAnimation).animationName+' '+a.currentTime).join())
        if(clipped) await snap(tv,slug+'-clipped')
        assert.equal(clipped,'',slug+' clipped TV cards')
        await bar(false)
        await snap(tv,slug+'-vote')
        await snap(family[1],slug+'-ballot')
        await Promise.all(votes.map(v=>v.first().tap()))
        await main()
        if(index) {
          await tv.locator('#partyRound[data-phase=result]').waitFor()
          assert.equal(await tv.locator('#result,.winner').count(),0,'The TV must build some suspense')
          await snap(tv,slug+'-suspense')
        }
        if(index) assert.equal(await tv.locator('article header .portrait').count(),4,'Now everybody may know')
        if(index===2) for(const [i,story] of stories.entries())
          assert.deepEqual(await tv.locator('article[data-seat="'+seats[i]+'"] .story>span>span').allTextContents(),story)
        await floor('result')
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
        // The last round keeps totals and places for the TV.
        const score=slug==='meter'?/^\+\d this round$/:/^\+\d this round • \d+ points? • \d/
        await Promise.all(family.map(p=>p.locator('#roundScore').filter({hasText:score}).waitFor()))
        if(slug===gameSlug) await snap(boss,slug+'-host-result')
        if(index===1) {
          // A paused result keeps the cards. Once the clock runs, the winner fills the TV again.
          assert.equal(await tv.locator('.doorstep').count(),0)
          await pause()
          await tv.locator('.doorstep.extra').waitFor({timeout:6000})
          if(process.env.SOFA_PREVIEW) {
            await tv.waitForTimeout(700)
            await snap(tv,slug+'-encore')
          } else assert.equal(await tv.locator('.doorstep').count(),1)
        }
        await main()
        if(index===1) {
          await tv.locator('#partyRound[data-phase=brief]').waitFor()
          assert.equal(await tv.locator('.doorstep,.stage,.showing').count(),0,'Next clears the encore')
        }
        if(slug==='meter') {
          await tv.locator('#champion').waitFor()
          await tv.waitForTimeout(2200)
          await snap(tv,'final')
          await Promise.all(family.map(p=>p.locator('#roundScore').filter({hasText:/^Final score: \d+ points? • \d/}).waitFor()))
          await snap(boss,'host-final')
          // Somebody who came late may pick a character now, and the TV mentions it.
          await tv.locator('#progress').filter({hasText:'Somebody new?'}).waitFor()
          const late=track(await browser.newPage({viewport:{width:360,height:680}}))
          await late.goto(origin+'phone.html#'+code)
          await late.locator('#cast button:enabled').first().waitFor()
          await late.close()
          await main()
          await tv.getByText('Round 1 of 4').waitFor()
        }
        await Promise.all(family.map(p=>p.locator(slug==='meter'?'#round[data-phase=wait]':'#round'+writing).waitFor()))
      }
      if(index===2) await clockwork()
      if(remote) {
        // Everything above ran without one click on the TV. Leaving takes two taps.
        await boss.locator('#hostBack:enabled').tap()
        await boss.locator('#hostBack').filter({hasText:/round\?|game\?/}).waitFor()
        await tv.waitForTimeout(400)
        assert.ok(await tv.locator('#partyRound').isVisible())
        await boss.locator('#hostBack').tap()
        await tv.locator('#partyRound').waitFor({state:'detached'})
        await boss.locator('#hostNext:enabled').filter({hasText:'Start round'}).waitFor()
      } else {
        await control('#return')
        await tv.click('#return')
      }
      await screen('4 / 10 joined')
      await press('Change game')
      await press('Pick a game')
      await screen('Pick a game')
      console.log(title+' submissions, voting, results and room closure passed.')
    }
    type Heard={said:string[]; clashes:string[]; levels:Record<'voice'|'band',number[]>}
    const {said,clashes,levels}=await tv.evaluate(()=>(window as unknown as {announcer:Heard}).announcer)
    const db=(all:number[])=>Math.round(10*Math.log10(all.reduce((a,b)=>a+b,0)/Math.max(1,all.length)))
    console.log('The announcer said '+said.length+' lines: '+said.join(', '))
    console.log('Speaker level: '+db(levels.voice)+' dB with the announcer, '+db(levels.band)+' dB without.')
    // These players press on faster than the announcer can speak, so some lines are dropped.
    assert.ok(said.length>2,'The announcer speaks on the TV')
    assert.deepEqual(clashes,[],'Nobody talks over a story')
    assert.deepEqual(overheard,[],'Phones never load the announcer or story audio')
    assert.deepEqual(early,[],'Copycats questions stay secret until the vote')
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
