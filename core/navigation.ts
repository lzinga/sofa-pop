import Phaser from 'phaser'
import { keyAction, padButtons, stickAction, type Action } from './keys'

export type { Action }
export type Navigate = (action:Action, down:boolean, source:string, repeat?:boolean, reverse?:boolean) => void

/** Keyboard, TV remote and gamepad actions share one focus and activation path. */
export function navigation(s:Phaser.Scene, send:Navigate, cancel:()=>void) {
  const input=s.input, kb=input.keyboard, pads=input.gamepad
  const K=Phaser.Input.Keyboard.Events, G=Phaser.Input.Gamepad.Events, I=Phaser.Input.Events
  const key=(e:KeyboardEvent) => {
    const action = keyAction(e)
    if (!action) return
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) {
      if (e.type === 'keyup') cancel()
      return
    }
    e.preventDefault()
    send(action,e.type==='keydown','key:'+(e.code||action),e.repeat,e.shiftKey)
  }
  const pad=(down:boolean) => (p:Phaser.Input.Gamepad.Gamepad,b:Phaser.Input.Gamepad.Button) => {
    if (padButtons[b.index]) send(padButtons[b.index],down,'pad:'+p.index+':'+b.index)
  }
  const press=pad(true), release=pad(false)
  let previous: Action|undefined
  const stick=() => {
    const p=pads?.pad1
    if (!p?.connected) { previous=undefined; return }
    const {x,y}=p.leftStick
    if (Math.max(Math.abs(x),Math.abs(y))<.4) previous=undefined
    const next=stickAction(x,y)
    if (!next) return
    if (next!==previous) send(next,true,'stick')
    previous=next
  }
  kb?.on(K.ANY_KEY_DOWN,key).on(K.ANY_KEY_UP,key)
  pads?.on(G.BUTTON_DOWN,press).on(G.BUTTON_UP,release).on(G.DISCONNECTED,cancel)
  input.on(I.POINTER_UP_OUTSIDE,cancel).on(I.GAME_OUT,cancel)
  s.game.events.on(Phaser.Core.Events.BLUR,cancel)
  s.events.on(Phaser.Scenes.Events.UPDATE,stick)
  s.events.once(Phaser.Scenes.Events.SHUTDOWN,()=>{
    kb?.off(K.ANY_KEY_DOWN,key).off(K.ANY_KEY_UP,key)
    pads?.off(G.BUTTON_DOWN,press).off(G.BUTTON_UP,release).off(G.DISCONNECTED,cancel)
    input.off(I.POINTER_UP_OUTSIDE,cancel).off(I.GAME_OUT,cancel)
    s.game.events.off(Phaser.Core.Events.BLUR,cancel)
    s.events.off(Phaser.Scenes.Events.UPDATE,stick)
  })
}
