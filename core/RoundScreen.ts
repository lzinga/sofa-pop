import { h, render, type ComponentChildren } from 'preact'
import { element, overlay, showGuide } from './Guide'
import { portrait, portraitStyle } from './portrait'
import { Match } from './Match'
import type { RoundEffect } from './feedback'
import type { Announcer, Cue } from './Announcer'
import type { Round } from './BaseRound'
import type { StepRound } from './StepRound'
import type { Show, Stage } from './Show'
import { stepShow } from './StepShow'
import type { Session } from './Session'
import type { HostButton, HostDesk, Seat } from './net'
import { graphemes } from './net/room'
import { Absence } from './Absence'
import type { LobbyGame } from './game'
import { onTV } from './extras'

export interface RoundSound {
  score?:(state:import('./audio').MusicState)=>void
  audio:(on:boolean)=>number
  // actor is the sender's index in the game's cast. It comes with 'sent' and 'voted'.
  /** The same switch as in the settings, so nobody has to leave a match to silence the TV. */
  mute?:{ on():boolean; toggle():void }
  effect?:(event:RoundEffect,actor?:number)=>void
  duck?:(quiet:boolean)=>void
  countdown?:(seconds:number)=>void
  voice?:Announcer
}

// Seconds the TV waits before it moves on by itself. Input deadlines are owned by the round.
const pace={
  read:(lines:string[])=>Math.max(6,Math.ceil(3+lines.join(' ').split(/\s+/).length/3)),
  recap:8,    // the longest a brief may take right after the rules
  rules:10,   // the rules count as read after this long
  credits:14, // the final scores stay this long before the credits
  page:9,     // a page of the credits
  sentence:2  // the brief waits this long for the announcer to finish
}
const ordinals=['one','two','three','four']

/**
 * One match on the TV: rules, a brief before each round and the final scores after the last one.
 * A Show draws what happens in between.
 * While the round is held, only the TV has something to say and phones show "Look at the TV!".
 * #next always acts at once. A countdown presses it for the host, unless they paused it.
 */
export function roundScreen(session:Session, game:LobbyGame, sound:RoundSound) {
  const room=session.room
  let root:HTMLElement|undefined, phase='', id=0, number=0
  let watch:number|undefined, crest='', offered='', full=false, turns=0
  let layer:ReturnType<typeof overlay>|undefined
  let absence=new Absence()
  let match:Match|undefined, briefed=false, guide:(()=>void)|undefined, recap=false, sent=0
  const cleanups:(()=>void)[]=[], credits=game.play?.credits
  /** Highlights of this match for the credits, and the page on screen. */
  let kept:unknown[]=[], pages:ComponentChildren[]=[], page=0
  let clock:number|undefined, left=0, label='', paused=false, waited=0, stepped=-Infinity
  let early=false, previousSecond:number|undefined, deadline:number|undefined
  let grace=0, again=false, lost=0
  function effect(event:RoundEffect,actor?:number){
    sound.effect?.(event,actor)
    if(root) cleanups.push(onTV(game,event,root,moving(),actor))
  }
  /** The phones the TV needs right now. One that locks itself during a show, or after its answer, holds nobody up. */
  function holding(r:Round){
    const missing=absence.missing(r)
    if(r.held) return r.opening?missing:[]
    return r.phase==='result'?missing:missing.filter(p=>r.pending.includes(p))
  }
  const offering=(r:Round)=>!r.held && r.pending.length || holding(r).length?absence.offer(r):undefined
  // The final scores need no phone. The line on top still says who is missing.
  const away=()=>!!room.round && !room.round.final && holding(room.round).length>0
  const button=()=>root?.querySelector<HTMLButtonElement>('#next')
  /** Nobody should wonder whose turn it is to close the rules. */
  function lead(){
    const line=document.querySelector('#partyRound #lead'), host=room.host
    if(line) line.textContent=host?host.name+', tap “Let’s play!” on your phone when everybody is ready.':''
  }
  const moving=()=>root!.classList.contains('motion') && !matchMedia('(prefers-reduced-motion: reduce)').matches
  const cols=(n:number)=>String(n<=5?n:Math.ceil(n/2))
  const quiet=(on:boolean)=>sound.duck?.(on)
  const say=(moment:string,cue?:Cue)=>sound.voice?.say(game.id,moment,cue)
  /** A card makes its own noise: the band dips and the announcer lets it speak. */
  const listen=(on:boolean)=>{quiet(on);sound.voice?.floor(on)}

  function clear(){
    clearInterval(clock)
    clearInterval(deadline)
    previousSecond=undefined
    sound.countdown?.(-1)
    sound.voice?.stop()
    left=waited=grace=0
    show.clear()
    cleanups.splice(0).forEach(clean=>clean())
    root?.replaceChildren()
    root?.removeAttribute('data-skipped')
    root?.removeAttribute('data-step')
  }
  function close(){
    guide?.()
    guide=undefined
    if(!root) return
    clear()
    clearInterval(watch)
    absence=new Absence()
    layer?.close()
    root=layer=undefined
    show.cleanup?.()
    room.round=undefined
    early=false
    match=undefined
    phase=''
    id=turns=page=0
    kept=pages=[]
    offered=''
    lost=0
    paused=again=false
    sound.audio(false)
  }
  const stage:Stage={
    game,sound,cleanups,heading,buttons,beat,timer,cols,moving,effect,say,quiet,listen,
    get root(){return root!},get number(){return number},get paused(){return paused},get left(){return left},
    get phase(){return phase},set phase(value){phase=value},
    get label(){return label},set label(value){label=value},
    fresh(){
      clearInterval(clock)
      left=waited=0
      absence.fresh()
    },
    refresh:()=>update(),
    record(r){
      const before=match!.played
      match!.record(r)
      if(credits && match!.played>before) kept.push(credits.keep(r as StepRound))
    }
  }
  const show:Show=stepShow(stage,game.play!)
  const leave=()=>{close();session.publish()}

  // One authoritative clock on the TV. Only whole-second changes cross the network.
  function timer(r:Round){
    r.startTimer()
    r.pauseTimer(paused)
    const badge=element('div',root!)
    badge.id='countdown'
    badge.setAttribute('role','timer')
    const plus=element('button',root!.querySelector('footer')!,'+15 s')
    plus.id='extend'
    plus.dataset.tone='silent'
    plus.setAttribute('aria-label','Add 15 seconds')
    root!.querySelector('#pause')!.before(plus)
    plus.onclick=()=>{
      if(room.round!==r || !r.extend())return
      sound.countdown?.(-1)
      sound.effect?.('extended')
      session.publish()
    }
    deadline=window.setInterval(()=>{
      if(r!==room.round || paused || r.ready)return
      const seconds=r.seconds
      if(seconds===undefined || seconds>0 && seconds===previousSecond)return
      if(!seconds && r.expire()){
        // Automatic entries aren't player presses. Give the buzzer the last word.
        sent=r.progress.size
        sound.countdown?.(0)
      }
      session.publish()
    },125)
  }
  function showClock(r:Round){
    const el=root?.querySelector<HTMLElement>('#countdown')
    const plus=root?.querySelector<HTMLButtonElement>('#extend')
    if(!el || !plus)return
    const remaining=r.seconds
    plus.hidden=plus.disabled=el.hidden=remaining===undefined
    if(remaining===undefined){
      if(previousSecond!==undefined)sound.countdown?.(-1)
      previousSecond=undefined
      return
    }
    el.setAttribute('aria-label',(paused?'Paused, ':'')+remaining+' seconds left')
    el.classList.toggle('urgent',remaining<=10)
    el.toggleAttribute('data-paused',paused)
    el.style.setProperty('--time',100*remaining/r.duration+'%')
    if(game.play!.renderTimer)game.play!.renderTimer(el,{seconds:remaining,duration:r.duration,paused})
    else el.textContent=(paused?'Ⅱ ':'')+Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')
    if(!paused && remaining>0 && remaining<=10 && remaining!==previousSecond)sound.countdown?.(remaining)
    previousSecond=remaining
  }

  // The clock. Zero seconds means wait for the players or the host.
  function beat(seconds:number){
    clearInterval(clock)
    left=Math.ceil(seconds)
    clock=window.setInterval(tick,1000)
    relabel()
  }
  function relabel(){
    const next=button()
    if(next) next.textContent=label+(left>0 && left<=5 && !paused && !away()?' ('+left+')':'')
  }
  function tick(){
    const r=room.round
    if(!r || !root || paused) return
    if(!left) return
    // Nobody misses a step because their phone dropped out.
    if(away() || button()?.disabled) left=Math.max(left,3)
    else if(left===1 && phase==='brief' && sound.voice?.talking && grace<pace.sentence) grace++
    else if(!--left){
      stepped=performance.now()
      return go()
    }
    relabel()
  }

  /** Runs all through a match and notices how long somebody has been missing or silent. */
  function lookout(){
    const r=room.round
    if(!r || !root) return
    if(!paused && !early && !r.held && r.phase!=='result'){
      absence.tick(r)
      if(++waited===r.nudgeAfter){
        update()
        if(!r.duration && r.pending.some(p=>p.online)) say('slow')
      }
    }
    // A phone that blinks for a second is not worth mentioning.
    if(!away()){
      if(lost>3 && r.seated.every(p=>p.online) && !show.performing?.(r)) say('returned')
      lost=0
    } else if(++lost===4) say('waiting',{priority:3,fresh:8})
    // The host's phone needs the button too.
    if(offered!==(offering(r)?.key ?? '')) session.publish()
  }
  function skip(key:string){
    const r=room.round, next=r && absence.skip(r,key)
    if(!r || !next) return
    if(next!==r){
      early=false
      again=true
      room.round=next
      id=next.id
      phase=''
    } else {
      size(r.players.length)
    }
    session.publish()
  }

  function start(ruled=false){
    // Later rounds go to everybody who is still here.
    if(root && room.round) { if(!absence.canDeal(room.round)) return }
    else {
      // The lobby needs enough phones. One that fell asleep there joins the next question once it is back.
      if(ruled) absence.look(room.seats)
      else absence.begin(room.seats)
      if(room.seats.some(p=>p.local) || absence.present(room.seats).length<game.minPlayers) return
    }
    if(!briefed){
      const opened=performance.now()
      guide=showGuide(game,()=>{
        guide=undefined
        briefed=true
        recap=performance.now()-opened>pace.rules*1000
        // A phone that locked itself during the rules is no reason to go back. The brief waits for it.
        start(true)
        // Somebody may have left while the rules were up.
        if(!room.round) session.publish()
      },()=>{guide=undefined;session.publish()},sound.voice)
      lead()
      session.publish()
      return
    }
    if(!root){
      layer=overlay(game,()=>{})
      root=layer.root
      sound.audio(true)
      watch=window.setInterval(lookout,1000)
    }
    const players=absence.present(room.seats)
    if(!match || match.finished){
      match=new Match(show.length(players.length))
      kept=pages=[]
    }
    phase=''
    number=match.played+1
    effect('start')
    const r=show.deal(players,++id,++turns,room.seats)
    early=number>1
    r.held=!early
    room.round=r
    session.publish()
  }
  /** Whatever comes next. The host button and the clock both end up here. */
  function go(){
    const r=room.round
    if(!r || !root) return
    if(early){
      early=false
    } else if(r.phase==='result' && !r.held) return ending(r)
    else if(!show.go(r)) return
    session.publish()
  }

  const over=()=>phase==='final' || phase==='credits'
  /** There is another page of the credits to turn to. */
  const rolling=()=>!!credits && over() && !(phase==='credits' && page===pages.length-1)
  /** Final scores, then the credits if the game has any, then a new match. */
  function ending(r:Round){
    if(!r.final) return start()
    if(!over()) return scores(r)
    if(!rolling()) return start()
    page=phase==='final'?0:page+1
    if(!page) pages=credits!.pages(kept,match!.standings().map(row=>{
      const seat=r.seated.find(p=>p.number===row.seat)!
      return {...row,name:seat.name,portrait:h('div',{class:'portrait','data-cast':game.id,style:portraitStyle(game,seat.i)})}
    }))
    turnPage(r)
    session.publish()
  }
  function turnPage(r:Round){
    clear()
    phase='credits'
    root!.dataset.phase=phase
    // Somebody who came late may take a seat now, even if the host hurried through the scores.
    r.podium=true
    root!.classList.remove('dense')
    crest=game.title+'   •   '+credits!.title
    element('strong',root!,crest)
    const main=element('main',root!), last=page===pages.length-1
    main.className='stage'
    render(pages[page],main)
    cleanups.push(()=>render(null,main))
    element('p',root!).id='progress'
    effect('page')
    buttons(last?'New game':'Next page',true)
    beat(last?0:credits!.seconds ?? pace.page)
    update()
  }

  const sure=()=>match?.played?'End this game?':'Discard round?'
  // Keep the broadcast unobstructed. The host phone can use these same
  // controls while the tray is closed, including when the TV is on a remote.
  function tvControls(){
    const menu=element('button',root!,'•••')
    menu.id='tvMenu'
    menu.title='Game controls'
    menu.setAttribute('aria-label',menu.title)
    menu.setAttribute('aria-controls','tvControls')
    menu.setAttribute('aria-expanded','false')
    const panel=element('footer',root!)
    panel.id='tvControls'
    panel.setAttribute('aria-label',menu.title)
    panel.hidden=true
    const close=()=>{
      panel.hidden=true
      menu.setAttribute('aria-expanded','false')
      menu.textContent='•••'
      menu.focus({preventScroll:true})
    }
    menu.onclick=()=>{
      if(!panel.hidden)return close()
      panel.hidden=false
      menu.setAttribute('aria-expanded','true')
      menu.textContent='×'
      panel.querySelector<HTMLButtonElement>('button:enabled:not([hidden])')?.focus({preventScroll:true})
    }
    const outside=(e:Event)=>{
      if(!panel.hidden && e.target!==menu && !panel.contains(e.target as Node))close()
    }
    root!.addEventListener('pointerdown',outside)
    cleanups.push(()=>root?.removeEventListener('pointerdown',outside))
    panel.onclick=e=>{
      const target=e.target as HTMLElement
      if(panel.isConnected && !panel.hidden && target.tagName==='BUTTON' &&
        !target.dataset.confirm && target.id!=='extend')close()
    }
    return panel
  }
  function buttons(text:string,done=false){
    label=text
    const controls=tvControls()
    const next=element('button',done?root!:controls,text)
    next.id='next'
    // Skip the second half of a double click, and a press that lost a race with the clock.
    next.onclick=e=>{ if(e.detail<2 && performance.now()-stepped>600) go() }
    if(sound.mute){
      const {on,toggle}=sound.mute, mute=element('button',controls,on()?'Sound on':'Sound off')
      mute.id='mute'
      mute.onclick=()=>{
        toggle()
        mute.textContent=on()?'Sound on':'Sound off'
        show.volume?.()
        session.publish()
      }
    }
    if(!done || rolling()){
      const pause=element('button',controls,paused?'Resume':'Pause')
      pause.id='pause'
      pause.onclick=()=>{
        paused=!paused
        room.round?.pauseTimer(paused)
        sound.countdown?.(-1)
        pause.textContent=paused?'Resume':'Pause'
        sound.voice?.stop()
        say(paused?'paused':'resumed',{fresh:1})
        relabel()
        session.publish()
      }
    }
    const back=element('button',controls,'Return to lobby')
    back.id='return'
    back.dataset.tone='back'
    back.onclick=()=>{
      if(done || back.dataset.confirm) return leave()
      back.dataset.confirm='yes'
      back.textContent=sure()
      setTimeout(()=>{delete back.dataset.confirm;back.textContent='Return to lobby'},3000)
    }
  }
  function size(players:number){
    root!.classList.toggle('dense',players>5)
    root!.querySelector('main')?.style.setProperty('--cols',cols(players))
  }
  function heading(r:Round,step:string,title:string){
    clear()
    sent=0
    full=false
    root!.dataset.phase=phase
    root!.dataset.variant=r.rules.variant ?? ''
    size(r.players.length)
    crest=game.title+'   •   Round '+number+' of '+match!.length+'   /   '+step
    element('strong',root!,crest)
    return element('h1',root!,title)
  }
  function brief(r:Round){
    // Nobody needs the same instructions twice in a row.
    const short=recap && !again?r.rules.recap:undefined
    recap=false
    const lines=short ?? r.rules.brief ?? game.steps.map(step=>(step.icon?step.icon+' ':'')+step.title)
    heading(r,'Get ready',r.rules.title)
    const list=element('main',root!)
    list.id='brief'
    lines.forEach((line,i)=>element('p',list,line).style.setProperty('--i',String(i)))
    element('p',root!).id='progress'
    buttons('Go!')
    const seconds=pace.read([r.rules.title,...lines])
    beat(early?Math.min(6,seconds):short?Math.min(pace.recap,seconds):seconds)
    // A second deal explains itself on the screen.
    if(!again) say('round-'+ordinals[number-1],{delay:1})
    again=false
  }
  function scores(r:Round){
    clear()
    show.cleanup?.(r)
    phase='final'
    root!.dataset.phase=phase
    const rows=match!.standings()
    const best=rows.filter(s=>s.place===1).map(s=>r.name(s.seat))
    // Last place lands first. The champion's name and the confetti wait for the final card.
    const crown=!moving()?0:rows.length*(rows.length>5?.18:.35)+.3
    root!.style.setProperty('--crown',crown+'s')
    crest=game.title+'   •   Final scores'
    element('strong',root!,crest)
    // Keep long ties on the TV. The gold cards below still name every winner.
    const names=best.join(' & ')
    const champions=graphemes(names).length>28?best.length+' players':names
    const headline=best.length===1?names+' wins the game!':
      best.length===rows.length?'Everyone shares the crown!':champions+' share the crown!'
    element('h1',root!,headline).id='champion'
    const grid=element('main',root!)
    size(rows.length)
    rows.forEach((row,i)=>{
      const card=element('article',grid)
      card.dataset.seat=String(row.seat)
      card.dataset.place=String(row.place)
      card.style.setProperty('--i',String(rows.length-1-i))
      const actor=element('header',card)
      actor.append(portrait(game,r.seated.find(p=>p.number===row.seat)!.i))
      element('b',actor,r.name(row.seat))
      element('div',card,['🥇','🥈','🥉'][row.place-1] ?? '#'+row.place)
      element('small',card,row.total+(row.total===1?' point':' points'))
      if(row.place===1)card.className='winner'
    })
    element('p',root!).id='progress'
    buttons(credits?credits.title:'New game',true)
    if(credits) beat(pace.credits)
    const timers=[
      setTimeout(()=>{
        effect('final')
        say(best.length>1?'final-tie':'final-winner',{delay:.2,fresh:8})
      },crown*1000),
      ...credits?[]:[setTimeout(()=>say('rematch'),crown*1000+12000)],
      setTimeout(()=>{r.podium=true;session.publish()},crown*1000+1000)
    ]
    cleanups.push(()=>timers.forEach(clearTimeout))
    update()
  }

  function message(r:Round,ready:boolean){
    if(rolling()) return '\u00a0'
    if(over()) return 'Fancy a rematch?'+(r.podium && !room.locked && room.seats.length<game.maxPlayers?'   •   Somebody new? Return to the lobby for the code.':'')
    if(phase==='brief') return early?'Your phone is ready. Start whenever you like!':'Eyes up here! Your phone wakes up in a moment.'
    const slow=r.pending.filter(p=>p.online), late=waited>=r.nudgeAfter && slow.length>0
    return show.message(r,ready,late?names(slow):undefined,r.progress.size+' / '+r.crowd.length)
  }
  const names=(people:Seat[])=>{
    const all=people.map(p=>'#'+p.number+' '+p.name)
    return all.length>3?all.slice(0,2).join(', ')+' and '+(all.length-2)+' more':all.join(', ')
  }
  /** The button that goes on without missing players, while the host may use it. */
  function leaveOut(r:Round){
    const offer=offering(r)
    if(!offer?.enough) return
    const [{name,number:seat}]=offer.people
    const twin=r.seated.filter(p=>p.name===name).length>1, long=graphemes(name).length>14
    return {key:offer.key,sure:'Really go on?',label:'Go without '+
      (offer.people.length>1?offer.people.length+' players':long?'#'+seat:twin?'#'+seat+' '+name:name)}
  }
  function absent(r:Round){
    const missing=holding(r), offer=offering(r), next=leaveOut(r)
    offered=offer?.key ?? ''
    const few=offer?!offer.enough:!r.held && r.phase==='result' && (!r.final || phase==='final') && !missing.length && !absence.canDeal(r)
    const who=missing.length?missing:offer?.people ?? r.seated.filter(p=>!p.online)
    const crown=root!.querySelector(':scope > strong')!
    const waiting=missing.length>0 || few
    crown.classList.toggle('waiting',waiting)
    // The clock may be off for a long time, or by accident.
    const still=paused && phase!=='final'
    crown.classList.toggle('paused',still && !waiting)
    crown.textContent=!waiting?(still?'Paused   •   ':'')+crest:few?'Too few players without '+names(who)+'. Wait a bit, or return to the lobby.':
      'Waiting for '+names(who)+'   •   Wake your phone, or open the link again'
    const old=root!.querySelector<HTMLElement>('#skip')
    if(old?.dataset.key===next?.key) return
    old?.remove()
    if(!next) return
    const button=element('button',root!.querySelector('footer')!,next.label)
    button.id='skip'
    button.dataset.key=next.key
    root!.querySelector('#return')!.before(button)
    button.onclick=e=>{
      if(e.detail>1 && !button.dataset.confirm) return
      if(button.dataset.confirm) { if(performance.now()-Number(button.dataset.confirm)>300) skip(next.key); return }
      button.dataset.confirm=String(performance.now())
      button.textContent=next.sure
      setTimeout(()=>{delete button.dataset.confirm;button.textContent=next.label},3000)
    }
  }
  function update(){
    const r=room.round
    sound.score?.(r && phase!=='credits'?show.mood(r):{phase:'lobby',progress:0})
    if(guide) lead()
    if(!r || !root) return
    absence.look(r.seated)
    if(r.opening && (early || r.held)){
      if(phase!=='brief'){
        phase='brief'
        brief(r)
      }
    } else if(!over()) show.update(r)
    showClock(r)
    const ready=r.ready
    if(!early && !r.held && r.phase!=='result'){
      const news=r.progress.size>sent, last=ready && !full
      if(news){
        sent=r.progress.size
        const latest=[...r.progress.keys()].at(-1)
        effect(last?'allIn':r.voting?'voted':'sent',r.seated.find(p=>p.number===latest)?.i)
      }
      full=ready
      // The step is also complete once the host goes on without the last player.
      if(last || ready && news){
        sound.voice?.stop()
        beat(show.complete(r))
      }
    }
    const next=button()!
    next.disabled=early || r.held?false:r.phase!=='result'?!ready:(!r.final || over() && !rolling()) && !absence.canDeal(r)
    relabel()
    if(!next.disabled && over() && document.activeElement===document.body) next.focus()
    root.querySelector('#progress')!.textContent=message(r,ready)
    absent(r)
  }
  /** What the host's phone offers. It mirrors the buttons on this screen, or nothing in the lobby. */
  function menu():ReturnType<HostDesk['menu']>{
    const next=document.querySelector<HTMLButtonElement>('#partyRound #next'), r=room.round
    if(!next) return
    if(guide) return {screen:'guide',next:{label:next.textContent!,on:!next.disabled},
      back:{label:'Back to lobby',sure:'Really go back?'}}
    if(!r || !root) return
    const done=over()
    // Releasing a held phase and pausing both give a button a new meaning.
    const out=leaveOut(r)
    return {screen:[r.id,show.key(r),phase,page,r.held,paused,out?.key].join(),next:{label,on:!next.disabled},
      skip:out && {label:out.label,sure:out.sure},
      early,
      extend:r.seconds?'+15 s':undefined,
      mute:sound.mute?(sound.mute.on()?'Mute TV':'Unmute TV'):undefined,
      pause:done && !rolling()?undefined:paused?'Resume':'Pause',
      back:{label:'Return to lobby',sure:done?'Really leave?':sure()}}
  }
  /** The phone has already asked for a second tap before it sends 'back'. */
  function press(button:HostButton){
    if(button==='back' && root) return leave()
    if(button==='skip') return room.round && root?skip(leaveOut(room.round)?.key ?? ''):undefined
    document.querySelector<HTMLButtonElement>('#partyRound #'+(button==='back'?'return':button))?.click()
  }
  return {start,update,menu,press,close}
}
