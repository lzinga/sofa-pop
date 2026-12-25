import { element, overlay, showGuide } from './Guide'
import { portrait } from './portrait'
import { Match } from './Match'
import type { RoundEffect } from './feedback'
import type { Announcer, Cue } from './Announcer'
import type { TvCard } from './round'
import type { Session } from './Session'
import type { HostButton, HostDesk, Seat } from './net'
import { graphemes } from './net/room'
import { Absence } from './Absence'
import type { LobbyGame } from './game'
import type { PartyScene } from './PartyScene'
import { RoundState } from './RoundState'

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

// Seconds the TV waits before it moves on by itself. Input deadlines are owned by RoundState.
const pace={
  read:(lines:string[])=>Math.max(6,Math.ceil(3+lines.join(' ').split(/\s+/).length/3)),
  allIn:2, voted:2, deal:1.5, settle:3, suspense:3,
  result:6,
  recap:8,    // the longest a brief may take right after the rules
  rules:10,   // the rules count as read after this long
  sentence:2  // the brief waits this long for the announcer to finish
}
const ordinals=['one','two','three','four']

/**
 * One match on the TV: brief, write, reveal, vote, result, and the final scores after the last round.
 * While the round is held, only the TV has something to say and phones show "Look at the TV!".
 * #next always acts at once. A countdown presses it for the host, unless they paused it.
 */
export function roundScreen(scene:PartyScene, session:Session, game:LobbyGame, sound:RoundSound) {
  const room=session.room
  let root:HTMLElement|undefined, phase='', id=0, number=0
  let watch:number|undefined, crest='', offered='', full=false, turns=0
  let layer:ReturnType<typeof overlay>|undefined
  let absence=new Absence()
  const length=game.rounds ?? 1
  let match=new Match(length), briefed=false, guide=false, recap=false, sent=0
  let cleanups:(()=>void)[]=[], cards:(TvCard & {seat:number})[]=[]
  let clock:number|undefined, left=0, label='', paused=false, waited=0, stepped=-Infinity
  let early=false, previousSecond:number|undefined, deadline:number|undefined
  let held=false, tour=0, turn=0, grace=0, again=false, lost=0
  const effect=(event:RoundEffect,actor?:number)=>sound.effect?.(event,actor)
  /** The phones the TV needs right now. One that locks itself during a show, or after its answer, holds nobody up. */
  function holding(r:RoundState){
    const missing=absence.missing(r)
    if(r.held) return r.phase==='write'?missing:[]
    return r.phase==='result'?missing:missing.filter(p=>r.pending.includes(p))
  }
  const offering=(r:RoundState)=>!r.held && r.pending.length || holding(r).length?absence.offer(r):undefined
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
    left=waited=turn=grace=0
    tour++
    cards.splice(0).forEach(card=>card.stop())
    cleanups.splice(0).forEach(clean=>clean())
    root?.replaceChildren()
    root?.removeAttribute('data-skipped')
  }
  function close(){
    if(!root) return
    clear()
    clearInterval(watch)
    absence=new Absence()
    layer?.close()
    root=layer=undefined
    game.round?.cleanup?.()
    room.round=undefined
    early=false
    match=new Match(length)
    phase=''
    id=turns=0
    offered=''
    lost=0
    held=paused=again=false
    sound.audio(false)
  }
  scene.events.once('shutdown',close)
  const leave=()=>{close();session.publish()}

  // One authoritative clock on the TV. Only whole-second changes cross the network.
  function timer(r:RoundState){
    r.startTimer()
    r.pauseTimer(paused)
    const badge=element('div',root!)
    badge.id='countdown'
    badge.setAttribute('role','timer')
    const plus=element('button',root!.querySelector('footer')!,'+15 s')
    plus.id='extend'
    plus.setAttribute('aria-label','Add 15 seconds')
    root!.querySelector('#pause')!.before(plus)
    plus.onclick=()=>{
      if(room.round!==r || !r.extend())return
      sound.countdown?.(-1)
      session.publish()
    }
    deadline=window.setInterval(()=>{
      if(r!==room.round || paused || r.ready)return
      const seconds=r.seconds
      if(seconds===undefined || seconds>0 && seconds===previousSecond)return
      if(!seconds && r.expire())sound.countdown?.(0)
      session.publish()
    },125)
  }
  function showClock(r:RoundState){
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
    if(r.game.renderTimer)r.game.renderTimer(el,{seconds:remaining,duration:r.duration,paused})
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
      if(++waited===absence.nudgeAfter(r)){
        update()
        if(phase==='write' && !r.duration && r.pending.some(p=>p.online)) say('slow')
      }
    }
    // A phone that blinks for a second is not worth mentioning.
    if(!away()){
      if(lost>3 && r.seated.every(p=>p.online) && !(r.game.loud && r.held && phase==='vote')) say('returned')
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
    } else if(phase==='write'){
      for(const card of root!.querySelectorAll<HTMLElement>('main article'))
        if(!r.players.some(p=>String(p.number)===card.dataset.seat)) card.remove()
      size(r.players.length)
    }
    session.publish()
  }

  function start(ruled=false){
    if (!game.round) return
    // Later rounds go to everybody who is still here.
    if(root && room.round) { if(!absence.canDeal(room.round)) return }
    else {
      // The lobby needs enough phones. One that fell asleep there joins the next question once it is back.
      if(ruled) absence.look(room.seats)
      else absence.begin(room.seats)
      if(room.seats.some(p=>p.local) || absence.present(room.seats).length<game.minPlayers) return
    }
    if(!briefed){
      guide=true
      const opened=performance.now()
      showGuide(scene,game,()=>{
        guide=false
        briefed=true
        recap=performance.now()-opened>pace.rules*1000
        // A phone that locked itself during the rules is no reason to go back. The brief waits for it.
        start(true)
        // Somebody may have left while the rules were up.
        if(!room.round) session.publish()
      },()=>{guide=false;session.publish()},sound.voice)
      lead()
      session.publish()
      return
    }
    if(!root){
      layer=overlay(scene,game,()=>{})
      root=layer.root
      sound.audio(true)
      watch=window.setInterval(lookout,1000)
    }
    if(match.finished) match=new Match(length)
    phase=''
    number=match.played+1
    effect('start')
    const r=new RoundState(game.round,absence.present(room.seats),++id,++turns,room.seats)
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
    } else if(!r.held && r.ready && r.ballot?.showResult){
      r.held=true
      phase='tally'
      held=true
      showBallot(r,true)
    } else if(r.held && r.phase==='vote' && r.duel){
      r.draw()
      r.advance()
      r.held=true
      match.record(r)
    } else if(r.held && phase!=='tally'){
      sound.voice?.stop()
      // A host in a hurry skips the rest of a staged reveal too.
      if(left && phase==='result') root.dataset.skipped=''
      r.held=false
    } else if(r.phase==='result') return r.final && phase!=='final'?scores(r):start()
    else {
      if(!r.advance()) return
      phase=''
      r.held=true
      match.record(r)
    }
    session.publish()
  }

  const sure=()=>match.played?'End this game?':'Discard round?'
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
        cards.forEach(card=>card.volume?.())
        session.publish()
      }
    }
    if(!done){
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
  function heading(r:RoundState,step:string,title:string){
    clear()
    sent=0
    full=false
    root!.dataset.phase=phase
    root!.dataset.variant=r.rules.variant ?? ''
    size(r.players.length)
    crest=game.title+'   •   Round '+number+' of '+match.length+'   /   '+step
    element('strong',root!,crest)
    return element('h1',root!,title)
  }
  function brief(r:RoundState){
    // Nobody needs the same instructions twice in a row.
    const short=recap && !again?r.rules.recap:undefined
    recap=false
    const lines=short ?? r.rules.brief ?? game.steps.map(step=>step.icon+' '+step.title)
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
  function table(r:RoundState){
    const grid=element('main',root!)
    grid.style.setProperty('--cols',cols(r.players.length))
    const ordered=r.phase==='write'?r.players:r.order.flatMap(n=>r.players.filter(p=>p.number===n))
    ordered.forEach((p,order)=>{
      const card=element('article',grid)
      card.style.setProperty('--i',String(order))
      card.dataset.seat=String(p.number)
      card.dataset.position=String(order+1)
      const actor=element('header',card)
      if(r.game.anonymousLabel && r.phase==='vote')element('b',actor,r.game.anonymousLabel+' '+(order+1))
      else {
        actor.append(portrait(game,p.i))
        element('b',actor,r.name(p.number))
      }
      const content=element('div',card)
      if(r.phase==='write') return
      const made=r.game.card(content,r.entries.get(p.number)!,()=>sound.audio(true),r.rules.variant,listen,r.rules.prompt(p.number))
      if(made) cards.push({seat:p.number,...typeof made==='function'?{stop:made}:made})
    })
    element('p',root!).id='progress'
  }
  function write(r:RoundState){
    heading(r,'Create',r.rules.title)
    element('p',root!,r.rules.coach ?? 'Answer on your phone. Keep it secret!').id='coach'
    table(r)
    absence.fresh()
    buttons('Reveal entries')
    timer(r)
    beat(0)
    const {aloud}=r.rules
    if(aloud?.write) sound.voice?.read(game.id,aloud.write,{delay:.3})
    if(!aloud?.write || number===1) say('phones-open',{delay:.3,fresh:8})
  }
  function showBallot(r:RoundState,reveal:boolean){
    const ballot=r.ballot!
    heading(r,reveal?'Results':'Vote '+(r.ballotIndex+1)+' of '+r.ballots.length,ballot.question)
    const grid=element('main',root!)
    grid.dataset.index=String(r.ballotIndex)
    ballot.render(grid,r,reveal)
    element('p',root!).id='progress'
    effect(reveal?'page':'reveal')
    buttons(reveal?'Continue':'Start voting')
    beat(reveal?3:1)
  }
  function reveal(r:RoundState){
    if(r.ballot)return showBallot(r,false)
    const players=r.players.length, wait=(r.rules.deal ?? pace.deal)*(players>5?.66:1)
    heading(r,'Vote',r.rules.tease ?? r.rules.question)
    if(!r.rules.odd) element('div',root!,r.rules.title)
    table(r)
    effect('reveal')
    buttons('Start voting')
    const shows=cards.filter(card=>card.show)
    say('reveal',{delay:.2,within:r.game.loud?1.75:undefined})
    root!.style.setProperty('--deal',shows.length?'.2s':wait+'s')
    if(!shows.length){
      if(moving()) for(let i=1;i<players;i++){
        const timer=setTimeout(()=>{if(r.held) effect('card')},i*wait*1000)
        cleanups.push(()=>clearTimeout(timer))
      }
      return beat(pace.settle+players*wait)
    }
    root!.querySelectorAll<HTMLButtonElement>('main button').forEach(b=>{b.disabled=true})
    beat(0)
    void perform(shows,1.8,()=>beat(1))
  }
  /** Every card plays by itself, one after another. Pausing waits between cards. */
  async function perform(shows:TvCard[],pause:number,done:()=>void){
    const mine=tour, rest=async(ms:number)=>{
      do await new Promise(done=>setTimeout(done,ms)); while(mine===tour && paused)
      return mine===tour
    }
    if(!await rest(pause*1000)) return
    for(const card of shows){
      turn++
      update()
      if(!room.round?.game.loud) effect(phase==='result'?'encore':'page')
      await card.show!().catch(()=>{})
      if(mine!==tour || (phase!=='result' && !await rest(800))) return
    }
    done()
  }
  function vote(r:RoundState){
    tour++
    cards.forEach(card=>card.stop())
    if(r.rules.aloud?.vote) sound.voice?.read(game.id,r.rules.aloud.vote,{delay:.3})
    say(r.ballot?.announcement ?? 'votes-open',{delay:.3,fresh:8})
    clearInterval(clock)
    left=waited=0
    absence.fresh()
    root!.style.setProperty('--deal','0s')
    root!.querySelectorAll<HTMLButtonElement>('main button').forEach(b=>{b.disabled=false})
    if(r.rules.tease){
      const title=root!.querySelector('h1')!
      title.textContent=r.rules.question
      title.className='asked'
    }
    label='Show results'
    timer(r)
  }
  function result(r:RoundState){
    const title=heading(r,'Results',!r.hasVotes?'Voting closed':r.rules.odd?'':r.rules.suspense ?? 'And the winner is…')
    title.dataset.title=''
    table(r)
    for(const card of root!.querySelectorAll('article')){
      // Empty lines keep their space, so nothing jumps when the votes appear.
      element('small',card,'\u00a0')
      element('small',card,'\u00a0').className='score'
    }
    buttons('Show it!')
    if(r.rules.odd){
      // The game stages this reveal itself, with its own styles and sound.
      outcome(r)
      if(r.hasVotes)effect(r.caught?'caught':'escaped')
    } else {
      quiet(true)
      cleanups.push(()=>quiet(false))
      if(r.hasVotes)say('votes-in',{delay:.1,within:pace.suspense})
    }
    beat(pace.suspense)
  }
  function outcome(r:RoundState){
    const title=root!.querySelector<HTMLElement>('[data-title]')!
    title.textContent=r.result()
    title.id='result'
    const points=r.points()
    const rank=(seat:number)=>r.ballots.length?points.get(seat)!:r.count(seat)
    const high=Math.max(...r.players.map(p=>rank(p.number)))
    for(const {number:seat} of r.players){
      const card=root!.querySelector('[data-seat="'+seat+'"]')!
      const [tally,score]=card.querySelectorAll(':scope > small')
      const votes=r.count(seat), odd=seat===r.rules.odd
      tally.textContent=(r.timedOut.has(seat)?'Auto • ':'')+(odd?(r.rules.oddLabel ?? 'Odd player')+' • ':'')+votes+(votes===1?' vote':' votes')
      const row=r.standings?.find(s=>s.seat===seat)
      if(row) score.textContent='+'+points.get(seat)+'  •  '+row.total+' total'
      if(high && (r.rules.odd?odd:rank(seat)===high))card.className='winner'
    }
  }
  function verdict(r:RoundState){
    if(!r.rules.odd){
      outcome(r)
      quiet(false)
      if(r.hasVotes)effect(root!.querySelectorAll('.winner').length>1?'tie':'win')
    }
    label=r.final?'Final scores':'Next round'
    beat(pace.result)
    const cheer=()=>{if(r.ending) say(r.ending,{delay:.2,fresh:6})}
    // A single winner takes a bow if there is time for the full performance.
    const high=Math.max(...r.players.map(p=>r.count(p.number)))
    const bows=!high || r.rules.odd || r.players.length>(r.game.maxEncorePlayers ?? Infinity)?[]:cards.filter(card=>card.show && r.count(card.seat)===high)
    if(bows.length!==1){cheer();return}
    // The encore shares the six-second result window.
    if(!r.game.loud) cheer()
    void perform(bows,.45,()=>{bows.forEach(card=>card.stop())})
  }
  function scores(r:RoundState){
    clear()
    game.round?.cleanup?.()
    r.entries.clear()
    phase='final'
    root!.dataset.phase=phase
    const rows=match.standings()
    const best=rows.filter(s=>s.place===1).map(s=>r.name(s.seat))
    // Last place lands first. The champion's name and the confetti wait for the final card.
    const crown=!moving()?0:rows.length*(rows.length>5?.18:.35)+.3
    root!.style.setProperty('--crown',crown+'s')
    crest=game.title+'   •   Final scores'
    element('strong',root!,crest)
    element('h1',root!,best.length===1?best[0]+' wins the game!':best.join(' & ')+' share the crown!').id='champion'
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
    buttons('New game',true)
    const timers=[
      setTimeout(()=>{
        effect('final')
        say(best.length>1?'final-tie':'final-winner',{delay:.2,fresh:8})
      },crown*1000),
      setTimeout(()=>say('rematch'),crown*1000+12000),
      setTimeout(()=>{r.podium=true;session.publish()},crown*1000+1000)
    ]
    cleanups.push(()=>timers.forEach(clearTimeout))
    update()
  }

  function message(r:RoundState,ready:boolean){
    if(phase==='tally') return 'Every vote counts toward the round score.'
    if(phase==='final') return 'Fancy a rematch?'+(r.podium && !room.locked && room.seats.length<game.maxPlayers?'   •   Somebody new? Return to the lobby for the code.':'')
    if(phase==='brief') return early?'Your phone is ready. Start whenever you like!':'Eyes up here! Your phone wakes up in a moment.'
    if(phase==='result') return r.held && !r.rules.odd?'\u00a0':
      r.rules.odd && !r.rules.outcome?'The odd player escapes a tie.':r.rules.reveal
    if(r.held && r.duel && !turn) return 'Only two in this one, so both share the win!'
    if(r.held) return turn?(r.game.showLabel ?? 'Entry')+' '+turn+' of '+r.players.length:'Look up here first. Voting opens in a moment!'
    if(ready && phase==='vote' && r.abstained.size)return 'Time’s up! Counting submitted votes…'
    if(ready && phase==='write' && r.timedOut.size)return 'Time’s up! Here come the entries…'
    if(ready) return phase==='write'?'Everyone’s in! Eyes up here…':'All votes are in! Drumroll, please…'
    const count=r.progress.size+' / '+r.crowd.length+(phase==='write'?' sent':' voted')+'   •   '
    const slow=r.pending.filter(p=>p.online), late=waited>=absence.nudgeAfter(r) && slow.length>0
    if(phase==='vote') return count+(late?'Still choosing: '+names(slow)+'. Take your time!':
      r.rules.voteCoach ?? 'Talk it over, then vote on your phone!')
    return late && r.rules.nudge?r.rules.nudge(names(slow)):count+'No peeking at other phones!'
  }
  const names=(people:Seat[])=>{
    const all=people.map(p=>'#'+p.number+' '+p.name)
    return all.length>3?all.slice(0,2).join(', ')+' and '+(all.length-2)+' more':all.join(', ')
  }
  /** The button that goes on without missing players, while the host may use it. */
  function leaveOut(r:RoundState){
    const offer=offering(r)
    if(!offer?.enough) return
    const [{name,number:seat}]=offer.people
    const twin=r.seated.filter(p=>p.name===name).length>1, long=graphemes(name).length>14
    return {key:offer.key,sure:'Really go on?',label:'Go without '+
      (offer.people.length>1?offer.people.length+' players':long?'#'+seat:twin?'#'+seat+' '+name:name)}
  }
  function absent(r:RoundState){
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
    // The band keeps the secret until the TV names the winner.
    sound.score?.(r ? {
      phase:r.held && r.phase==='result' ? 'vote' : r.phase,
      progress:r.progress.size/Math.max(1,r.crowd.length),
      variant:r.rules.variant,caught:r.caught
    } : {phase:'lobby',progress:0})
    if(guide) lead()
    if(!r || !root) return
    absence.look(r.seated)
    const stage=r.phase==='write' && (early || r.held)?'brief':r.phase
    if(phase!==stage && phase!=='final' && phase!=='tally'){
      phase=stage
      held=r.held
      ;({brief,write,vote:reveal,result})[stage](r)
    }
    if(held && !r.held){
      held=false
      if(phase==='vote') vote(r)
      else if(phase==='result') verdict(r)
    }
    showClock(r)
    const ready=r.ready
    if(!early && !r.held && r.phase!=='result'){
      const news=r.progress.size>sent, last=ready && !full
      if(news){
        sent=r.progress.size
        const latest=[...r.progress.keys()].at(-1)
        effect(last?'allIn':phase==='write'?'sent':'voted',r.seated.find(p=>p.number===latest)?.i)
      }
      full=ready
      // The step is also complete once the host goes on without the last player.
      if(last || ready && news){
        beat(r.ballot?1:phase==='write'?pace.allIn:pace.voted)
        sound.voice?.stop()
        if(phase==='write') say('all-in',{within:pace.allIn})
        // The other games open the envelope on the next screen.
        else if(r.rules.odd && r.hasVotes) say('votes-in',{within:pace.voted})
      }
    }
    if(r.held && phase==='vote') label=r.duel?'Show results':'Start voting'
    const next=button()!
    next.disabled=early || r.held?false:r.phase!=='result'?!ready:(phase==='final' || !r.final) && !absence.canDeal(r)
    relabel()
    if(!next.disabled && phase==='final' && document.activeElement===document.body) next.focus()
    root.querySelector('#progress')!.textContent=message(r,ready)
    absent(r)
    if(phase==='write')for(const p of r.players){
      const card=root.querySelector<HTMLElement>('[data-seat="'+p.number+'"]')!
      card.querySelector(':scope > div')!.textContent=r.entries.has(p.number)?'✓ Sent':p.online?'Thinking…':'Reconnecting…'
      card.classList.toggle('sent',r.entries.has(p.number))
    }
  }
  /** What the host's phone offers. It mirrors the buttons on this screen, or nothing in the lobby. */
  function menu():ReturnType<HostDesk['menu']>{
    const next=document.querySelector<HTMLButtonElement>('#partyRound #next'), r=room.round
    if(!next) return
    if(guide) return {screen:'guide',next:{label:next.textContent!,on:!next.disabled},
      back:{label:'Back to lobby',sure:'Really go back?'}}
    if(!r || !root) return
    const done=phase==='final'
    // Releasing a held phase and pausing both give a button a new meaning.
    const out=leaveOut(r)
    return {screen:[r.id,r.ballotIndex,phase,r.held,paused,out?.key].join(),next:{label,on:!next.disabled},
      skip:out && {label:out.label,sure:out.sure},
      early,
      extend:r.seconds?'+15 s':undefined,
      mute:sound.mute?(sound.mute.on()?'Mute TV':'Unmute TV'):undefined,
      pause:done?undefined:paused?'Resume':'Pause',
      back:{label:'Return to lobby',sure:done?'Really leave?':sure()}}
  }
  /** The phone has already asked for a second tap before it sends 'back'. */
  function press(button:HostButton){
    if(button==='back' && root) return leave()
    if(button==='skip') return room.round && root?skip(leaveOut(room.round)?.key ?? ''):undefined
    document.querySelector<HTMLButtonElement>('#partyRound #'+(button==='back'?'return':button))?.click()
  }
  return {start,update,menu,press}
}
