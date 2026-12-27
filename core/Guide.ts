import type { LobbyGame } from './game'
import type { Announcer } from './Announcer'
import { preferences, type PartyScene } from './PartyScene'
import { portrait } from './portrait'

export function element<K extends keyof HTMLElementTagNameMap>(tag:K,parent:HTMLElement,text='') {
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
}

/** A full-screen HTML layer over the Phaser scene with its own remote and keyboard focus. */
export function overlay(scene:PartyScene,game:LobbyGame,back:(root:HTMLElement)=>void) {
  const root=element('section',document.body)
  root.id='partyRound'
  root.dataset.game=game.id
  root.style.setProperty('--accent',game.accent)
  root.classList.toggle('motion',preferences.motion)
  scene.input.enabled=false
  function navigate(e:KeyboardEvent){
    e.stopImmediatePropagation()
    if(e.type!=='keydown')return
    const menu=root.querySelector<HTMLButtonElement>('#tvMenu')
    const drawer=root.querySelector<HTMLElement>('#tvControls:not([hidden])')
    const buttons=Array.from((drawer ?? root).querySelectorAll<HTMLButtonElement>('button:enabled'))
      .filter(b=>!b.closest('[hidden]'))
    const i=buttons.indexOf(document.activeElement as HTMLButtonElement)
    if(e.key.startsWith('Arrow')){
      e.preventDefault()
      const delta=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1
      const next=root.querySelector<HTMLButtonElement>('#next:enabled')
      if(i<0) (drawer ? buttons[0] : menu ?? next ?? buttons[0])?.focus()
      else buttons[(i+delta+buttons.length)%buttons.length].focus()
    } else if(['OK','Select','Enter',' '].includes(e.key)){
      e.preventDefault()
      // With nothing focused, only the main button may react. OK must never pause or leave by accident.
      if(!e.repeat) (buttons[i] ?? (drawer ? menu : root.querySelector<HTMLButtonElement>('#next:enabled') ?? menu))?.click()
    } else if(['Escape','GoBack','BrowserBack'].includes(e.key)){
      e.preventDefault()
      if(!e.repeat){if(menu)menu.click();else back(root)}
    }
  }
  window.addEventListener('keydown',navigate,true)
  window.addEventListener('keyup',navigate,true)
  let open=true
  return {root,close(){
    if(!open)return
    open=false
    window.removeEventListener('keydown',navigate,true)
    window.removeEventListener('keyup',navigate,true)
    root.remove()
    scene.input.enabled=true
  }}
}

/** Illustrated rules. Pass start to offer the first round, or omit it for a plain help screen. */
export function showGuide(scene:PartyScene,game:LobbyGame,start?:()=>void,cancelled?:()=>void,voice?:Announcer) {
  voice?.stop()
  const cancel=()=>{voice?.stop();close();cancelled?.()}
  const {root,close}=overlay(scene,game,cancel)
  scene.events.once('shutdown',close)
  root.dataset.phase='guide'
  element('strong',root,game.title+'   •   How to play')
  element('h1',root,game.hook)
  const list=element('main',root)
  list.style.setProperty('--cols',String(game.steps.length))
  voice?.say(game.id,'rules-intro',{delay:.5,fresh:60})
  game.steps.forEach((step,i)=>{
    const card=element('article',list)
    card.style.setProperty('--i',String(i))
    const art=element('header',card)
    art.append(portrait(game,i%game.cast.length))
    if(step.icon) {
      const icon=element('span',art,step.icon)
      icon.className='icon'
      icon.setAttribute('aria-hidden','true')
    }
    element('b',card,(i+1)+'. '+step.title)
    element('div',card,step.text)
    // The card being read out steps forward.
    voice?.say(game.id,'rules-step-'+(i+1),{delay:.5,fresh:60,start:()=>{
      list.querySelector('.telling')?.classList.remove('telling')
      card.classList.add('telling')
    }})
  })
  const info=[(game.round || game.play && !game.play.rounds) && game.rounds ? game.rounds+' rounds' : '',game.scoring].filter(Boolean)
  if(info.length)element('p',root,info.join('   •   '))
  // The round screen names the player who has the button.
  if(start) element('p',root).id='lead'
  const controls=element('footer',root)
  const next=element('button',controls,start?'Let’s play!':'Got it!')
  next.id='next'
  next.onclick=()=>{voice?.stop();close();start?.()}
  if(start){
    const back=element('button',controls,'Back to lobby')
    back.id='return'
    back.onclick=cancel
  }
  next.focus()
  return close
}
