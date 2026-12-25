import type { HostButton, HostMenu } from '../core/net'

type Send = (button:HostButton,id:string) => boolean
const get = (id:string) => document.getElementById(id) as HTMLButtonElement
const bar = get('hostBar')
const next = get('hostNext'), pause = get('hostPause'), back = get('hostBack'), skip = get('hostSkip'), why = get('hostWhy')
// A new screen ignores taps for a moment. The second half of a double tap must not land on it.
const settle = 700
let menu: HostMenu | undefined
let send: Send = () => false
let ready = 0
let asked = 0 // when the first of two taps happened
let asking: 'back' | 'skip' | undefined
let waiting = false
let settling: number | undefined, reply: number | undefined, asks: number | undefined

function draw() {
  const more=get('moreTime')
  more.hidden=!menu?.extend
  more.disabled=waiting || Date.now()<ready
  bar.hidden = !menu || !menu.early && document.querySelector('#round[data-input]')!==null
  if (!menu) return
  const off = waiting || Date.now() < ready
  const label = (button:HTMLButtonElement,text = '') => {
    button.hidden = !text
    if (button.textContent !== text) button.textContent = text
  }
  label(next,menu.next?.label)
  label(pause,menu.pause)
  label(get('hostMute'),menu.mute)
  get('hostMute').disabled=off
  label(back,asking === 'back' ? menu.back?.sure : menu.back?.label)
  label(skip,asking === 'skip' ? menu.skip?.sure : menu.skip?.label)
  next.disabled = off || !menu.next?.on
  pause.disabled = back.disabled = skip.disabled = off
  why.textContent = menu.next?.on ? '' : menu.next?.why ?? ''
}
function calm() {
  clearTimeout(asks)
  asked = 0
  asking = undefined
}

/** The TV has answered, so the bar works again. A refused press needs no message: the bar is current. */
export function hostReply() {
  clearTimeout(reply)
  waiting = false
  draw()
}
export function hideHost() {
  calm()
  clearTimeout(settling)
  menu = undefined
  hostReply()
}
/** Mirrors the TV buttons on the host's phone. Other phones get no menu and see nothing. */
export function showHost(now:HostMenu|undefined,sender:Send) {
  if (!now) {
    if (menu) hideHost()
    return
  }
  send = sender
  if (now.id !== menu?.id) {
    calm()
    ready = Date.now()+settle
    clearTimeout(settling)
    settling = window.setTimeout(draw,settle+20)
  }
  menu = now
  draw()
}

function press(button:HostButton) {
  if (!menu || waiting || Date.now() < ready) return
  if (!send(button,menu.id)) return
  waiting = true
  clearTimeout(reply)
  reply = window.setTimeout(hostReply,4000)
  draw()
}
get('moreTime').onclick = () => press('extend')
next.onclick = () => press('next')
get('hostMute').onclick = () => press('mute')
pause.onclick = () => press('pause')
/** Leaving the round and leaving somebody out both take a second tap. */
function twice(button:'back'|'skip') {
  if (asking !== button) {
    calm()
    asked = Date.now()
    asking = button
    asks = window.setTimeout(() => { calm(); draw() },3000)
    return draw()
  }
  if (Date.now()-asked < 300) return
  calm()
  press(button)
}
back.onclick = () => twice('back')
skip.onclick = () => twice('skip')
