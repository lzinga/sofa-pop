import type { ComponentChildren, CSSProperties } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import type { Feedback } from '../feedback'
import type { LobbyGame } from '../game'
import { portraitStyle } from '../portrait'
import { preferences } from '../preferences'
import { menu } from './menu'

/** Stage units to CSS. The whole menu is drawn for 1600 x 900 and scales with the TV. */
export const px = (n:number) => n/10+'rem'

type ScreenProps = {
  /** What is on it, for screen readers and tests. */
  label:string
  back?():void
  /** A button got the focus, from the remote or the mouse. */
  onFocus?(button:HTMLElement):void
  /** The middle and the edge of the rays behind it. Leave it out for a picture of your own. */
  colors?:readonly [string,string]
  /** Limits menu.scss of this game to its own pages. */
  game?:string
  class?:string
  children:ComponentChildren
}
/** A whole page. */
export function Screen({label,back,onFocus,colors,game,class:name='',children}:ScreenProps) {
  useLayoutEffect(() => { menu.leave = back; menu.focused = onFocus; menu.describe(label) })
  return <div class={'page '+name+(colors ? ' rays' : '')+(preferences.motion ? ' motion' : '')} data-game={game}
    style={colors && {'--center':colors[0],'--edge':colors[1]}}>{children}</div>
}

/** A card over the page. Put its buttons in a <footer>. */
export const Panel = ({title,width=810,height=455,class:name='',children}:
  {title:string; width?:number; height?:number; class?:string; children:ComponentChildren}) =>
  <section class={'panel '+name} role="dialog" aria-label={title} style={{width:px(width),height:px(height)}}>
    <h2>{title}</h2>
    {children}
  </section>

export const Message = ({title,children}:{title:string; children:ComponentChildren}) =>
  <Panel title={title} width={890} height={500} class="message">
    <p>{children}</p>
    <footer><Button class="gold" onClick={() => menu.dismiss()}>Got it!</Button></footer>
  </Panel>

type ButtonProps = {
  /** Where it goes and how it looks: gold, printed or a class of your own. */
  class?:string
  icon?:'play'|'help'|'settings'
  /** The sound of a press. */
  tone?:Feedback
  /** The one that OK on the remote presses before anything has focus. */
  main?:boolean
  disabled?:boolean
  onClick():void
  children:string
}
export const Button = ({class:name='',icon,tone,main,disabled,onClick,children}:ButtonProps) =>
  <button class={'pill '+name} data-tone={tone} data-main={main ? '' : undefined} disabled={disabled} onClick={onClick}>
    <span class="face">{icon && icons[icon]}<Fit>{children}</Fit></span>
  </button>

/** An invisible button over a painted one. */
export const Hit = ({class:name,label,tone,onClick}:{class:string; label:string; tone?:Feedback; onClick():void}) =>
  <button class={'hit '+name} aria-label={label} data-tone={tone} onClick={onClick}/>

const icons = {
  play:<svg class="icon" viewBox="-60 -60 120 120" aria-hidden="true"><path d="M-34-43 36 0-34 43Z" stroke="currentColor" stroke-width="15" stroke-linejoin="round"/></svg>,
  help:<b class="icon" aria-hidden="true">?</b>,
  settings:<svg class="icon" viewBox="-60 -60 120 120" aria-hidden="true">
    {Array.from({length:8},(_,i) => <rect x="-11" y="-55" width="22" height="26" rx="4" transform={'rotate('+i*45+')'}/>)}
    <circle r="31.5" fill="none" stroke="currentColor" stroke-width="23"/>
  </svg>
}

/** One line of text that shrinks when it is too long for its box. */
export function Fit({class:name='',children}:{class?:string; children:string}) {
  const line = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = line.current!, text = el.firstElementChild as HTMLElement
    el.style.setProperty('--fit',String(text.offsetWidth > el.clientWidth ? el.clientWidth/text.offsetWidth : 1))
  },[children])
  return <strong ref={line} class={'fit '+name}><span>{children}</span></strong>
}

/** The big slanted heading. */
export const Title = ({size=85,color,class:name='',children}:{size?:number; color?:string; class?:string; children:string}) =>
  <h1 class={name} data-text={children} style={{fontSize:px(size),color}}>{children}</h1>

type StarProps = { at?:[x:number,y:number]; size?:number; thin?:boolean; color?:string; class?:string; style?:CSSProperties }
/** A star with four points. A thin one is a glint without an outline. */
export function Star({at,size=30,thin=false,color=thin ? '#fffeeb' : '#ffcf26',class:name='',style}:StarProps) {
  const r = size+8, i = size*(thin ? .222 : .37)*Math.SQRT1_2
  return <svg class={'star '+(thin ? 'thin ' : '')+name} viewBox={[-r,-r,2*r,2*r].join(' ')} aria-hidden="true"
    style={{width:px(2*r),height:px(2*r),...at && {left:px(at[0]-r),top:px(at[1]-r)},fill:color,...style}}>
    <path d={`M0-${size} ${i}-${i} ${size} 0 ${i} ${i} 0 ${size}-${i} ${i}-${size} 0-${i}-${i}Z`}/>
  </svg>
}

/** A character of a game. Its picture changes when somebody saves another one. */
export const Portrait = ({game,actor}:{game:LobbyGame; actor:number}) =>
  <div class="portrait" data-cast={game.id} style={portraitStyle(game,actor)}/>
