import { randomKey, type HostButton, type Seat } from './net/room'
import type { Session } from './Session'
import type { PartyScene } from './PartyScene'

/** Games decide what the numbers mean, e.g. [steer, throttle, brake]. */
export interface LiveGame {
  tv(context:{
    scene:PartyScene
    players:readonly Seat[]
    read:(seat:number)=>readonly number[]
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

export function liveScreen(scene:PartyScene,session:Session,game:LiveGame){
  const {room}=session
  let stop:void | (()=>void)
  let exit:(()=>void)|undefined
  function close(){
    room.live=undefined
    stop?.()
    stop=undefined
    exit=undefined
  }
  scene.events.once('shutdown',close)
  function start(){
    if(room.live || room.round)return
    const inputs=room.live=new LiveInputs(randomKey())
    const finish=()=>{
      if(room.live!==inputs)return
      close()
      scene.dismiss()
      scene.stage.setVisible(true)
      session.publish()
    }
    scene.openLayer('Playing')
    scene.panel.add(scene.add.rectangle(800,450,1600,900,0x21132e))
    scene.stage.setVisible(false)
    scene.back(finish)
    exit=finish
    const cleanup=game.tv({scene,players:room.seats,read:inputs.read,finish})
    if(room.live!==inputs){cleanup?.();return}
    stop=cleanup
    scene.button(1470,55,210,'Back to lobby',finish,undefined,56,26)
    session.publish()
  }
  return {
    start,
    menu:()=>room.live && {screen:room.live.id,back:{label:'Return to lobby',sure:'End this game?'}},
    press(button:HostButton){if(button==='back')exit?.()}
  }
}
