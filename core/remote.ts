import type { Feedback } from './feedback'
import { keyAction, padButtons, stickAction, type Action } from './keys'

type Options = {
  cue(sound:Feedback):void
  /** Back on a remote, Escape on a keyboard or B on a gamepad. */
  back?():void
  /** A button got the focus. */
  focus?(control:HTMLElement):void
  /** What Enter presses while nothing has focus. Without it, the first button. */
  main?():HTMLElement|null|undefined
  /** Keeps the arrows inside one part, such as an open drawer. */
  within?():HTMLElement|null|undefined
}
export type Remote = ReturnType<typeof remote>

/**
 * Keyboard, TV remote, gamepad, mouse and touch for the buttons inside one element.
 * Buttons stay ordinary: give them onClick, and style [data-focus] and [data-held]. A window in
 * the background, such as the TV of practice mode, has no :focus.
 * data-tone picks the sound of a press. data-start is where the arrows begin while nothing has focus.
 * Buttons inside something `inert` or `hidden` do not count. Set `inert` on the element itself to stop all input.
 */
export function remote(root:HTMLElement,{cue,back,focus,main,within}:Options) {
  const off = new AbortController(), signal = off.signal
  let held:{control:HTMLElement; source:string}|undefined, current:HTMLElement|undefined, from = {x:0,y:0}
  const controls = () => [...(within?.() ?? root).querySelectorAll<HTMLElement>('button:enabled')]
    .filter(c => !c.closest('[inert],[hidden]'))
  const buttonAt = (e:Event) => (e.target as Element).closest<HTMLElement>('button:enabled')
  const focused = () => controls().find(c => c === current)

  function cancel() {
    if (held) delete held.control.dataset.held
    held = undefined
  }
  function mark(control?:HTMLElement) {
    if (control === current) return
    cancel()
    if (current) delete current.dataset.focus
    current = control
    if (!control) return
    control.dataset.focus = ''
    focus?.(control)
  }
  function select(control:HTMLElement,chime=true) {
    if (control === current) return
    mark(control)
    // Never take the keyboard from another window, such as a phone in practice mode.
    if (document.hasFocus()) control.focus({preventScroll:true})
    if (chime) cue('focus')
  }
  function hold(control:HTMLElement,source:string) {
    if (held) return
    held = {control,source}
    control.dataset.held = ''
    cue('down')
  }
  /** The nearest button that way. Past the edge, the next one in the page. */
  function next(at:HTMLElement,key:Action,direction:number) {
    const list = controls(), fallback = list[(list.indexOf(at)+direction+list.length)%list.length]
    if (key === 'Tab') return fallback
    const vertical = key === 'ArrowDown' || key === 'ArrowUp'
    const middle = (c:HTMLElement) => { const b = c.getBoundingClientRect(); return [b.x+b.width/2,b.y+b.height/2] }
    const [x,y] = middle(at)
    let best = fallback, least = Infinity
    for (const c of list) {
      const [cx,cy] = middle(c), along = direction*(vertical ? cy-y : cx-x), across = Math.abs(vertical ? cx-x : cy-y)
      if (along > 6 && along+across*2 < least) { best = c; least = along+across*2 }
    }
    return best
  }
  function navigate(key:Action,down:boolean,source:string,repeat=false,reverse=false) {
    if (root.inert) return
    if (!down) {
      if (held?.source !== source) return
      const {control} = held
      cancel()
      if (control.isConnected) control.click()
      return
    }
    if (key === 'Escape') {
      if (!repeat && back) { cancel(); cue('back'); back() }
      return
    }
    const list = controls()
    if (!list.length) return
    const at = focused() ?? list.find(c => 'start' in c.dataset)
    if (key === 'Enter' || key === ' ') {
      if (repeat) return
      const target = at ?? main?.() ?? list[0]
      select(target,false)
      hold(target,source)
      return
    }
    const direction = (key === 'Tab' && reverse) || key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1
    select(at ? next(at,key,direction) : list[direction < 0 ? list.length-1 : 0])
  }

  const key = (e:KeyboardEvent) => {
    const action = keyAction(e)
    if (!action) return
    if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) {
      if (e.type === 'keyup') cancel()
      return
    }
    e.preventDefault()
    navigate(action,e.type === 'keydown','key:'+(e.code || action),e.repeat,e.shiftKey)
  }
  window.addEventListener('keydown',key,{signal})
  window.addEventListener('keyup',key,{signal})
  window.addEventListener('blur',cancel,{signal})

  // Screen readers move the focus by themselves.
  root.addEventListener('focusin',e => mark(buttonAt(e) ?? undefined),{signal})
  // The browser already decides what counts as a click. These only move the focus and the look.
  root.addEventListener('pointerover',e => {
    const control = buttonAt(e)
    if (control && e.pointerType !== 'touch' && !e.buttons) select(control)
  },{signal})
  root.addEventListener('pointerout',e => {
    const control = buttonAt(e)
    if (!control || control.contains(e.relatedTarget as Node|null)) return
    cancel()
    if (control !== current) return
    mark()
    control.blur()
  },{signal})
  root.addEventListener('pointerdown',e => {
    const control = buttonAt(e)
    if (!control || e.button || held) return
    from = {x:e.clientX,y:e.clientY}
    select(control,false)
    hold(control,'pointer')
  },{signal})
  window.addEventListener('pointerup',cancel,{signal})
  window.addEventListener('pointercancel',cancel,{signal})
  root.addEventListener('click',e => {
    const control = buttonAt(e)
    if (!control) return
    // Sliding along a wide button is not a press.
    if (e.detail && Math.hypot(e.clientX-from.x,e.clientY-from.y) > innerHeight*.04) { e.stopPropagation(); return }
    if(control.dataset.tone!=='silent') cue((control.dataset.tone ?? 'select') as Feedback)
  },{signal,capture:true})

  // Gamepads have no button events in a browser.
  const down = new Set<string>()
  let pushed:Action|undefined, frame = 0
  function pads() {
    frame = 0
    const all = navigator.getGamepads().filter(p => p?.connected) as Gamepad[]
    if (!all.length) { down.clear(); pushed = undefined; cancel(); return }
    for (const pad of all) for (const [index,action] of Object.entries(padButtons)) {
      const source = 'pad:'+pad.index+':'+index, on = !!pad.buttons[+index]?.pressed
      if (on === down.has(source)) continue
      if (on) down.add(source); else down.delete(source)
      navigate(action,on,source)
    }
    const [x=0,y=0] = all[0].axes, way = stickAction(x,y)
    if (Math.max(Math.abs(x),Math.abs(y)) < .4) pushed = undefined
    if (way && way !== pushed) { pushed = way; navigate(way,true,'stick') }
    frame = requestAnimationFrame(pads)
  }
  const watch = () => { frame ||= requestAnimationFrame(pads) }
  window.addEventListener('gamepadconnected',watch,{signal})
  watch()
  signal.addEventListener('abort',() => cancelAnimationFrame(frame))
  return {
    /** Moves the focus without a sound, or takes it away. */
    select(control?:HTMLElement) { if (control) select(control,false); else mark() },
    get focused() { return focused() },
    stop() { mark(); off.abort() }
  }
}
