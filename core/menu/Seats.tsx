import { useImperativeHandle, useLayoutEffect, useRef } from 'preact/hooks'
import type { Ref } from 'preact'
import type { LobbyGame } from '../game'
import type { Seat } from '../net'
import { preferences } from '../preferences'
import { Fit, Portrait, px } from './parts'

/** Where a character is during a move, in stage units from the middle of its card. At rest y is -17. */
export type Pose = { x?:number; y?:number; angle?:number; scaleX?:number; scaleY?:number }
export type React = (seat:number,action:string)=>void

type Props = {
  game:LobbyGame
  seats:readonly Seat[]
  /** The number of the host, who wears the crown. */
  host?:number
  poses:Record<string,Pose>
  onJoin(actor:number):void
  onSelect(seat:Seat):void
  /** Makes somebody move, for example when they cheer. */
  react:Ref<React>
}

/** Every seat of a lobby, up to five in a row. */
export function Seats({game,seats,host,poses,onJoin,onSelect,react}:Props) {
  const puppets = useRef<(HTMLElement|null)[]>([]), known = useRef<(Seat|undefined)[]>([])
  const move:React = (number,action) => {
    const puppet = puppets.current[number-1]
    if (!puppet || !preferences.motion || !known.current[number-1]) return
    still(puppet)
    puppet.animate([rest,pose(poses[action])],{duration:220,iterations:4,direction:'alternate',easing:'cubic-bezier(.37,0,.63,1)'})
  }
  useImperativeHandle(react,() => move)
  const seated = Array.from({length:game.maxPlayers},(_,i) => seats.find(seat => seat.number === i+1))
  useLayoutEffect(() => {
    seated.forEach((seat,i) => {
      if (seat === known.current[i]) return
      known.current[i] = seat
      const puppet = puppets.current[i]!
      still(puppet)
      if (!seat) return
      if (preferences.motion) puppet.animate([pose(poses[game.cast[seat.i].motion]),rest],{duration:540,easing:'cubic-bezier(.34,1.56,.64,1)'})
      onJoin(seat.i)
    })
  })
  return <div class="seats">
    {seated.map((seat,i) =>
      <button key={i} class={seat ? seat.online ? 'seat' : 'seat away' : 'seat open'} disabled={!seat}
        aria-label={'Seat '+(i+1)+', '+(seat?.name ?? 'open')} onClick={() => onSelect(seat!)}>
        <div class="puppet" ref={el => { puppets.current[i] = el }}><Portrait game={game} actor={seat?.i ?? i}/></div>
        <Fit>{seat?.name ?? 'Open'}</Fit>
        <b>{i+1}</b>
        {host === i+1 && <svg class="crown" viewBox="-38 -27 76 52" aria-hidden="true"><path d="M-27 17-31-13-14 1 0-20 14 1 31-13 27 17Z"/></svg>}
      </button>)}
  </div>
}

const still = (puppet:HTMLElement) => puppet.getAnimations().forEach(move => move.cancel())
const pose = ({x=0,y=-17,angle=0,scaleX=1,scaleY=1}:Pose = {y:-55,angle:-10}) =>
  ({transform:`translate(${px(x)},${px(y+17)}) rotate(${angle}deg) scale(${scaleX},${scaleY})`})
const rest = pose({})
