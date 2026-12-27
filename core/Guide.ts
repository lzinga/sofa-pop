import type { LobbyGame } from './game'
import type { Announcer } from './Announcer'
import { stageBackdrop } from './backdrop'
import { menu } from './menu/menu'
import { preferences } from './preferences'
import { remote } from './remote'
import { portrait } from './portrait'

export function element<K extends keyof HTMLElementTagNameMap>(tag:K,parent:HTMLElement,text='') {
  const el=document.createElement(tag)
  el.textContent=text
  parent.append(el)
  return el
}

/** A full-screen layer over the menu. The remote, keyboard, gamepad and mouse work inside it until it closes. */
export function overlay(game:LobbyGame,back:(root:HTMLElement)=>void) {
  const root=element('section',document.body)
  root.id='partyRound'
  root.dataset.game=game.id
  root.style.setProperty('--accent',game.accent)
  root.classList.toggle('motion',preferences.motion)
  menu.cover(true)
  const clear=stageBackdrop(game,root)
  const corner=()=>root.querySelector<HTMLButtonElement>('#tvMenu')
  const drawer=()=>root.querySelector<HTMLElement>('#tvControls:not([hidden])')
  const input=remote(root,{
    // Rounds have sounds of their own.
    cue(){},
    back(){ const button=corner(); if(button) button.click(); else back(root) },
    within:drawer,
    // With nothing focused, only the main button may react. OK must never pause or leave by accident.
    main:()=>drawer()?corner():root.querySelector<HTMLButtonElement>('#next:enabled') ?? corner()
  })
  let open=true
  return {root,close(){
    if(!open)return
    open=false
    input.stop()
    clear()
    root.remove()
    menu.cover(false)
  }}
}

/** Illustrated rules. Pass start to offer the first round, or omit it for a plain help screen. */
export function showGuide(game:LobbyGame,start?:()=>void,cancelled?:()=>void,voice?:Announcer) {
  voice?.stop()
  const cancel=()=>{voice?.stop();close();cancelled?.()}
  const {root,close}=overlay(game,cancel)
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
  const info=[game.play && !game.play.rounds && game.rounds ? game.rounds+' rounds' : '',game.scoring].filter(Boolean)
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
