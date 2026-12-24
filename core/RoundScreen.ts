import { preferences } from './PartyScene'
import { portrait } from './portrait'
import type { Session } from './Session'
import type { LobbyGame } from './game'
import type { PartyScene } from './PartyScene'
import { RoundState } from './RoundState'

function element<K extends keyof HTMLElementTagNameMap>(tag:K,parent:HTMLElement,text='') {
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
}

export function roundScreen(scene:PartyScene, session:Session, game:LobbyGame, audio:(on:boolean)=>number) {
  const room=session.room
  let root:HTMLElement|undefined, phase='', number=0, volume=0
  const cleanups:(()=>void)[]=[]
  function clear(){
    cleanups.splice(0).forEach(clean=>clean())
    root?.replaceChildren()
  }
  function close(){
    if(!root) return
    clear()
    window.removeEventListener('keydown',navigate,true)
    window.removeEventListener('keyup',navigate,true)
    root.remove()
    root=undefined
    room.round=undefined
    phase=''
    audio(false)
    scene.input.enabled=true
  }
  scene.events.once('shutdown',close)
  const leave=()=>{close();session.publish()}
  function navigate(e:KeyboardEvent){
    if(!root) return
    e.stopImmediatePropagation()
    if(e.type!=='keydown')return
    const buttons=Array.from(root.querySelectorAll('button:enabled')) as HTMLButtonElement[]
    const i=buttons.indexOf(document.activeElement as HTMLButtonElement)
    if(e.key.startsWith('Arrow')){
      e.preventDefault()
      const delta=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1
      buttons[i<0?0:(i+delta+buttons.length)%buttons.length]?.focus()
    } else if(['OK','Select','Enter',' '].includes(e.key)){
      e.preventDefault()
      if(!e.repeat) buttons[Math.max(0,i)]?.click()
    } else if(['Escape','GoBack','BrowserBack'].includes(e.key)){
      e.preventDefault()
      if(!e.repeat) root.querySelector<HTMLButtonElement>('#return')?.focus()
    }
  }
  function start(){
    if (!game.round || room.seats.length<game.minPlayers || room.seats.some(p=>p.local || !p.online)) return
    if(!root){
      scene.input.enabled=false
      volume=audio(true)
      root=element('section',document.body)
      root.id='partyRound'
      root.dataset.game=game.id
      root.style.setProperty('--accent',game.accent)
      window.addEventListener('keydown',navigate,true)
      window.addEventListener('keyup',navigate,true)
    }
    phase=''
    room.round=new RoundState(game.round,room.seats,++number)
    session.publish()
  }
  function update(){
    const r=room.round
    if(!r || !root) return
    const result=r.phase==='result', writing=r.phase==='write'
    const ready=r.progress.size===r.players.length
    if(phase!==r.phase){
      clear()
      phase=r.phase
      root.dataset.phase=phase
      root.dataset.variant=r.rules.variant ?? ''
      root.classList.toggle('motion',preferences.motion)
      root.classList.toggle('dense',r.players.length>5)
      element('strong',root,game.title+'   •   Round '+number+'   /   '+(writing?'Create':result?'Results':'Vote'))
      const title=element('h1',root,writing?r.rules.title:result?r.result():r.rules.question)
      if(result) title.id='result'
      if(r.phase==='vote' && !r.rules.odd) element('div',root,r.rules.title)
      const grid=element('main',root)
      grid.style.setProperty('--cols',String(r.players.length<=5?r.players.length:Math.ceil(r.players.length/2)))
      const high=Math.max(...r.players.map(p=>r.count(p.number)))
      for(const p of r.players){
        const card=element('article',grid)
        card.dataset.seat=String(p.number)
        const actor=element('header',card)
        actor.append(portrait(game,p.i))
        element('b',actor,r.name(p.number))
        const content=element('div',card)
        if(!writing){
          const cleanup=r.game.card(content,r.entries.get(p.number)!,volume,r.rules.variant)
          if(cleanup)cleanups.push(cleanup)
        }
        if(result){
          const votes=r.count(p.number)
          const odd=p.number===r.rules.odd
          element('small',card,(odd?(r.rules.oddLabel ?? 'Odd cat')+' • ':'')+votes+(votes===1?' vote':' votes'))
          if(r.rules.odd?odd:votes===high)card.className='winner'
        }
      }
      element('p',root).id='progress'
      const controls=element('footer',root)
      const next=element('button',controls,result?'Play again':writing?'Reveal entries':'Show results')
      next.id='next'
      next.onclick=()=>{ if(result) start(); else if(r.advance()) session.publish() }
      const back=element('button',controls,'Return to lobby')
      back.id='return'
      back.onclick=()=>{
        if(result || back.dataset.confirm) return leave()
        back.dataset.confirm='yes'
        back.textContent='Discard round?'
        setTimeout(()=>{delete back.dataset.confirm;back.textContent='Return to lobby'},3000)
      }
    }
    const away=r.players.filter(p=>!p.online)
    const next=root.querySelector<HTMLButtonElement>('#next')!
    const disabled=result?!!away.length:!ready
    const focus=next.disabled && !disabled && document.activeElement===document.body
    next.disabled=disabled
    if(focus) next.focus()
    const progress=root.querySelector('#progress')!
    progress.textContent=result?(r.rules.odd && !r.rules.outcome?'The odd player escapes a tie.':r.rules.reveal):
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
