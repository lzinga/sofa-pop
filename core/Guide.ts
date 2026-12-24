import type { LobbyGame } from './game'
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
      if(!e.repeat) back(root)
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
export function showGuide(scene:PartyScene,game:LobbyGame,start?:()=>void) {
  const {root,close}=overlay(scene,game,()=>close())
  scene.events.once('shutdown',close)
  root.dataset.phase='guide'
  element('strong',root,game.title+'   •   How to play')
  element('h1',root,game.hook)
  const list=element('main',root)
  list.style.setProperty('--cols',String(game.steps.length))
  game.steps.forEach((step,i)=>{
    const card=element('article',list)
    card.style.setProperty('--i',String(i))
    const art=element('header',card)
    art.append(portrait(game,i%game.cast.length))
    const icon=element('span',art,step.icon)
    icon.className='icon'
    icon.setAttribute('aria-hidden','true')
    element('b',card,(i+1)+'. '+step.title)
    element('div',card,step.text)
  })
  element('p',root,game.rounds+' rounds   •   '+game.scoring)
  const controls=element('footer',root)
  const next=element('button',controls,start?'Let’s play!':'Got it!')
  next.id='next'
  next.onclick=()=>{close();start?.()}
  if(start){
    const back=element('button',controls,'Back to lobby')
    back.id='return'
    back.onclick=close
  }
  next.focus()
  return close
}
