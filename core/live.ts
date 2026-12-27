import type { Seat } from './net/room'

/** Games decide what the numbers mean, e.g. [steer, throttle, brake]. */
export interface LiveGame {
  /** Draws in root, which fills the TV. Return a function that clears up. */
  tv(context:{
    root:HTMLElement
    players:readonly Seat[]
    /** What a phone holds right now. */
    read:(seat:number)=>readonly number[]
    /** Runs step for every frame until the game ends, with the milliseconds since the last one. */
    frame:(step:(ms:number)=>void)=>void
    /** Back to the lobby. */
    finish:()=>void
  }):void | (()=>void)
  phone(root:HTMLElement,seat:number,set:(...values:number[])=>void):void | (()=>void)
}

const neutral:readonly number[]=Object.freeze([])
export class LiveInputs {
  private states=new Map<number,{values:number[],at:number}>()
  constructor(readonly id:string,private now=()=>performance.now()){}

  set(seat:number,values:unknown){
    if(!Array.isArray(values) || values.length>16 || !values.every(Number.isFinite))return
    if(!values.length){this.states.delete(seat);return}
    const at=this.now()
    if(at-(this.states.get(seat)?.at ?? -Infinity)<15)return
    this.states.set(seat,{values,at})
  }

  read=(seat:number):readonly number[]=>{
    const state=this.states.get(seat)
    return state && this.now()-state.at<350 ? state.values : neutral
  }
}

/** Send changes promptly, coalesce fast moves, and renew held controls. */
export function mountController(game:LiveGame,root:HTMLElement,seat:number,send:(values:number[])=>void){
  let values:number[]=[],last=-Infinity,dirty=false,closed=false
  function flush(){
    const now=performance.now()
    if(closed || now-last < (dirty?30:100) || !dirty && !values.length)return
    send(values)
    dirty=false
    last=now
  }
  function set(...next:number[]){
    if(closed || document.hidden)return
    values=next
    dirty=true
    flush()
  }
  function release(){
    values=[]
    dirty=false
    send(values)
  }
  const stop=game.phone(root,seat,set)
  const timer=window.setInterval(flush,16)
  window.addEventListener('pagehide',release)
  document.addEventListener('visibilitychange',release)
  return ()=>{
    closed=true
    clearInterval(timer)
    window.removeEventListener('pagehide',release)
    document.removeEventListener('visibilitychange',release)
    release()
    stop?.()
    root.replaceChildren()
  }
}
