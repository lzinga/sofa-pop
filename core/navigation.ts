import Phaser from 'phaser'

export type Action = 'ArrowUp'|'ArrowDown'|'ArrowLeft'|'ArrowRight'|'Enter'|'Escape'|'Tab'|' '
export type Navigate = (action:Action, down:boolean, source:string, repeat?:boolean, reverse?:boolean) => void
const arrows:Record<number,Action> = { 0:'Enter',1:'Escape',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight' }
const aliases:Record<string,Action> = {
  Up:'ArrowUp',Down:'ArrowDown',Left:'ArrowLeft',Right:'ArrowRight',
  Select:'Enter',OK:'Enter',GoBack:'Escape',BrowserBack:'Escape',Back:'Escape'
}
const keys = new Set(['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' ','Escape'])
const tvKeys: Record<number,Action> = { 23:'Enter', 461:'Escape', 10009:'Escape' }

/** Keyboard, TV remote and gamepad actions share one focus and activation path. */
export function navigation(s:Phaser.Scene, send:Navigate, cancel:()=>void) {
  const input=s.input, kb=input.keyboard, pads=input.gamepad
  const K=Phaser.Input.Keyboard.Events, G=Phaser.Input.Gamepad.Events, I=Phaser.Input.Events
  const key=(e:KeyboardEvent) => {
    const action = aliases[e.key] ?? tvKeys[e.keyCode] ?? e.key
    if (!keys.has(action)) return
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) {
      if (e.type === 'keyup') cancel()
      return
    }
    e.preventDefault()
    send(action as Action,e.type==='keydown','key:'+(e.code||action),e.repeat,e.shiftKey)
  }
  const pad=(down:boolean) => (p:Phaser.Input.Gamepad.Gamepad,b:Phaser.Input.Gamepad.Button) => {
    if (arrows[b.index]) send(arrows[b.index],down,'pad:'+p.index+':'+b.index)
  }
  const press=pad(true), release=pad(false)
  let previous: Action|undefined
  const stick=() => {
    const p=pads?.pad1
    if (!p?.connected) { previous=undefined; return }
    const {x,y}=p.leftStick
    if (Math.max(Math.abs(x),Math.abs(y))<.4) previous=undefined
    if (Math.max(Math.abs(x),Math.abs(y))<.7) return
    const next=Math.abs(x)>Math.abs(y) ? x>0?'ArrowRight':'ArrowLeft' : y>0?'ArrowDown':'ArrowUp'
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
