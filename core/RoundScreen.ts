import { element, overlay, showGuide } from './Guide'
import { portrait } from './portrait'
import { Match } from './Match'
import type { RoundEffect } from './feedback'
import type { Session } from './Session'
import type { LobbyGame } from './game'
import type { PartyScene } from './PartyScene'
import { RoundState } from './RoundState'

export interface RoundSound {
  audio:(on:boolean)=>number
  effect?:(event:RoundEffect)=>void
  duck?:(quiet:boolean)=>void
}

export function roundScreen(scene:PartyScene, session:Session, game:LobbyGame, sound:RoundSound) {
  const room=session.room
  let root:HTMLElement|undefined, phase='', number=0, volume=0
  const cleanups:(()=>void)[]=[]
  let layer:ReturnType<typeof overlay>|undefined
  let match=new Match(game.rounds), briefed=false, podium=false, sent=0
  const effect=(event:RoundEffect)=>sound.effect?.(event)
  function clear(){
    cleanups.splice(0).forEach(clean=>clean())
    root?.replaceChildren()
  }
  function close(){
    if(!root) return
    clear()
    layer?.close()
    root=layer=undefined
    room.round=undefined
    match=new Match(game.rounds)
    phase=''
    podium=false
    number=0
    sound.audio(false)
  }
  scene.events.once('shutdown',close)
  const leave=()=>{close();session.publish()}
  function start(){
    if (!game.round || room.seats.length<game.minPlayers || room.seats.some(p=>p.local || !p.online)) return
    if(!briefed){
      showGuide(scene,game,()=>{briefed=true;start()})
      return
    }
    if(!root){
      layer=overlay(scene,game,el=>el.querySelector<HTMLButtonElement>('#return')?.focus())
      root=layer.root
      volume=sound.audio(true)
    }
    if(match.finished) match=new Match(game.rounds)
    podium=false
    phase=''
    sent=0
    effect('start')
    room.round=new RoundState(game.round,room.seats,++number)
    session.publish()
  }
  function scores(r:RoundState){
    clear()
    podium=true
    root!.dataset.phase='final'
    const rows=match.standings()
    const best=rows.filter(s=>s.place===1).map(s=>r.name(s.seat))
    element('strong',root!,game.title+'   •   Final scores')
    element('h1',root!,best.length===1?best[0]+' wins the game!':best.join(' & ')+' share the crown!').id='champion'
    const grid=element('main',root!)
    grid.style.setProperty('--cols',String(rows.length<=5?rows.length:Math.ceil(rows.length/2)))
    rows.forEach((row,i)=>{
      const card=element('article',grid)
      card.dataset.seat=String(row.seat)
      card.dataset.place=String(row.place)
      card.style.setProperty('--i',String(rows.length-1-i))
      const actor=element('header',card)
      actor.append(portrait(game,r.players.find(p=>p.number===row.seat)!.i))
      element('b',actor,r.name(row.seat))
      element('div',card,['🥇','🥈','🥉'][row.place-1] ?? '#'+row.place)
      element('small',card,row.total+(row.total===1?' point':' points'))
      if(row.place===1)card.className='winner'
    })
    element('p',root!).id='progress'
    buttons('New game',start,true)
    effect('final')
    update()
  }
  function buttons(label:string,run:()=>void,done:boolean){
    const controls=element('footer',root!)
    const next=element('button',controls,label)
    next.id='next'
    next.onclick=run
    const back=element('button',controls,'Return to lobby')
    back.id='return'
    back.onclick=()=>{
      if(done || back.dataset.confirm) return leave()
      back.dataset.confirm='yes'
      back.textContent=match.played?'End this game?':'Discard round?'
      setTimeout(()=>{delete back.dataset.confirm;back.textContent='Return to lobby'},3000)
    }
  }
  function update(){
    const r=room.round
    if(!r || !root) return
    const result=r.phase==='result', writing=r.phase==='write'
    const ready=r.progress.size===r.players.length
    if(phase!==r.phase){
      clear()
      phase=r.phase
      sent=0
      if(result) effect(r.rules.odd?(r.caught?'caught':'escaped'):r.players.filter(p=>r.count(p.number)===Math.max(...r.players.map(q=>r.count(q.number)))).length>1?'tie':'win')
      else if(!writing) effect('reveal')
      root.dataset.phase=phase
      root.dataset.variant=r.rules.variant ?? ''
      root.classList.toggle('dense',r.players.length>5)
      element('strong',root,game.title+'   •   Round '+number+' of '+game.rounds+'   /   '+(writing?'Create':result?'Results':'Vote'))
      const title=element('h1',root,writing?r.rules.title:result?r.result():r.rules.question)
      if(result) title.id='result'
      if(r.phase==='vote' && !r.rules.odd) element('div',root,r.rules.title)
      const grid=element('main',root)
      grid.style.setProperty('--cols',String(r.players.length<=5?r.players.length:Math.ceil(r.players.length/2)))
      const high=Math.max(...r.players.map(p=>r.count(p.number)))
      r.players.forEach((p,order)=>{
        const card=element('article',grid)
        card.style.setProperty('--i',String(order))
        card.dataset.seat=String(p.number)
        const actor=element('header',card)
        actor.append(portrait(game,p.i))
        element('b',actor,r.name(p.number))
        const content=element('div',card)
        if(!writing){
          const cleanup=r.game.card(content,r.entries.get(p.number)!,volume,r.rules.variant,sound.duck)
          if(cleanup)cleanups.push(cleanup)
        }
        if(result){
          const votes=r.count(p.number)
          const odd=p.number===r.rules.odd
          element('small',card,(odd?(r.rules.oddLabel ?? 'Odd cat')+' • ':'')+votes+(votes===1?' vote':' votes'))
          const row=r.standings?.find(s=>s.seat===p.number)
          if(row) element('small',card,'+'+r.points().get(p.number)+'  •  '+row.total+' total').className='score'
          if(r.rules.odd?odd:votes===high)card.className='winner'
        }
      })
      element('p',root).id='progress'
      buttons(result?r.final?'Final scores':'Next round':writing?'Reveal entries':'Show results',()=>{
        if(result) return r.final?scores(r):start()
        if(!r.advance()) return
        match.record(r)
        session.publish()
      },false)
    }
    if(!result && r.progress.size>sent){
      sent=r.progress.size
      effect(ready?'allIn':writing?'sent':'voted')
    }
    const away=r.players.filter(p=>!p.online)
    const next=root.querySelector<HTMLButtonElement>('#next')!
    const disabled=result?!!away.length:!ready
    const focus=next.disabled && !disabled && document.activeElement===document.body
    next.disabled=disabled
    if(focus) next.focus()
    const progress=root.querySelector('#progress')!
    progress.textContent=podium?'Fancy a rematch?':result?(r.rules.odd && !r.rules.outcome?'The odd player escapes a tie.':r.rules.reveal):
      r.progress.size+' / '+r.players.length+(writing?' sent':' voted')+'   •   '+
      (ready?'Ready when you are!':writing?'Use your phone. Keep it secret!':'Discuss together, then vote on your phone.')
    if(away.length)progress.textContent+='   •   Reopen the same tab on '+away.map(p=>'#'+p.number).join(', ')
    if(writing)for(const p of r.players){
      const card=root.querySelector<HTMLElement>('[data-seat="'+p.number+'"]')!
      card.querySelector(':scope > div')!.textContent=r.entries.has(p.number)?'✓ Sent':p.online?'Thinking…':'Reconnecting…'
      card.classList.toggle('sent',r.entries.has(p.number))
    }
  }
  return {start,update}
}
