import { fit } from '../fit'

/** Today's shelf and the new one. A key pressed anywhere reaches both. */
const frame = (id:string) => document.querySelector<HTMLIFrameElement>('#'+id)!
const today = frame('today'), next = frame('new')
fit(today,true)
fit(next,true)

const key = (to:HTMLIFrameElement,type:string,init:KeyboardEventInit) => {
  const event = (to.contentWindow as Window & typeof globalThis).KeyboardEvent
  to.contentWindow!.dispatchEvent(new event(type,{...init,cancelable:true}))
}
// Today's TV opens on its first screen. Host a party leads to the shelf.
const opening = setInterval(() => {
  const scene = today.contentDocument?.querySelector('canvas')?.dataset.scene
  if (scene === 'shelf') { clearInterval(opening); document.body.dataset.ready = '' }
  else if (scene === 'home') for (const type of ['keydown','keyup']) key(today,type,{key:'Enter',code:'Enter'})
},400)

function mirror(source:Window,others:HTMLIFrameElement[]) {
  for (const type of ['keydown','keyup'] as const) source.addEventListener(type,e => {
    // Only real keys, or the two sides would answer each other forever.
    if (!e.isTrusted || e.ctrlKey || e.metaKey || e.altKey || !/^(Arrow|Tab$|Enter$)/.test(e.key)) return
    // Phaser ignores a key that somebody already handled, so leave the ones inside a side alone.
    if (source === window) e.preventDefault()
    for (const to of others) key(to,type,{key:e.key,code:e.code,repeat:e.repeat,shiftKey:e.shiftKey})
  },true)
}
mirror(window,[today,next])
for (const [side,other] of [[today,next],[next,today]]) {
  const start = () => mirror(side.contentWindow!,[other])
  side.addEventListener('load',start)
  if (side.contentDocument?.readyState === 'complete' && side.contentDocument.URL !== 'about:blank') start()
}
for (const button of document.querySelectorAll('button')) button.onclick = () => {
  document.body.dataset.view = button.value
  for (const other of document.querySelectorAll('button')) other.ariaPressed = String(other === button)
  button.blur()
}
new EventSource('screens-updates').onmessage = e => {
  const news = JSON.parse(e.data), page = next.contentDocument!
  if (news.code) next.contentWindow!.location.reload()
  else if (news.styles) page.querySelector<HTMLLinkElement>('link[rel=stylesheet]')!.href = 'shelf.css?'+Date.now()
}
