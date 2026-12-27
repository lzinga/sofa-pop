import { defineStep, showQuestion, type Question } from './step'

const colors = [
  ['Plum','#31162f'], ['Red','#d82945'], ['Blue','#185bdb'],
  ['Green','#008459'], ['Orange','#ed8000']
]
const width = 240, height = 160, maxStrokes = 64, maxPoints = 3300

// Each stroke is [ink, x, y, ...]. Integer pairs cost at most eight ASCII bytes.
function decode(entry:string):number[][] | undefined {
  if (typeof entry !== 'string' || entry.length > 32768 || /[^0-9,\[\]]/.test(entry)) return
  let lines:unknown
  try { lines = JSON.parse(entry) } catch { return }
  if (!Array.isArray(lines) || !lines.length || lines.length > maxStrokes) return
  let count = 0
  for (const line of lines) {
    if (!Array.isArray(line) || line.length < 3 || line.length % 2 !== 1) return
    count += (line.length-1)/2
    if (count > maxPoints) return
    for (let i=0; i<line.length; i++) {
      const limit = i === 0 ? colors.length-1 : i%2 ? width : height
      if (!Number.isInteger(line[i]) || line[i]<0 || line[i]>limit) return
    }
  }
  return lines
}

export function valid(entry:unknown):entry is string { return typeof entry === 'string' && !!decode(entry) }

function paper() {
  const canvas = document.createElement('canvas')
  canvas.width = width*3
  canvas.height = height*3
  canvas.style.cssText = 'display:block;margin:8px auto;background:white;border-radius:8px;width:100%;height:auto'
  const ctx = canvas.getContext('2d')!
  ctx.scale(3,3)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.lineWidth = 4
  function paint(lines:number[][]) {
    ctx.clearRect(0,0,width,height)
    for (const line of lines) {
      ctx.fillStyle = ctx.strokeStyle = colors[line[0]][1]
      ctx.beginPath()
      if (line.length === 3) {
        ctx.arc(line[1],line[2],2,0,2*Math.PI)
        ctx.fill()
      } else {
        ctx.moveTo(line[1],line[2])
        for (let i=3; i<line.length; i+=2) ctx.lineTo(line[i],line[i+1])
        ctx.stroke()
      }
    }
  }
  return {canvas,paint}
}

export function card(root:HTMLElement,entry:string) {
  const lines = decode(entry)
  if (!lines) return
  const {canvas,paint} = paper()
  canvas.dataset.sketch = ''
  canvas.setAttribute('role','img')
  canvas.setAttribute('aria-label','Player drawing')
  canvas.style.maxWidth = '45vh'
  canvas.style.maxHeight = '30vh'
  canvas.style.margin = '0 auto'
  paint(lines)
  root.append(canvas)
}

/** draft hears about every finished stroke, and once a second during a long one. */
export function compose(root:HTMLElement, submit:(entry:string)=>void, draft?:(entry:string)=>void) {
  const {canvas,paint} = paper()
  canvas.dataset.draw = ''
  canvas.setAttribute('aria-label','Draw with your finger, mouse or pen')
  canvas.style.touchAction = 'none'
  canvas.style.userSelect = canvas.style.webkitUserSelect = 'none'
  canvas.style.setProperty('-webkit-touch-callout','none')
  // iPhones need this as well as touch-action, or a long press or double tap brings up the magnifier.
  for (const name of ['touchstart','touchmove','touchend'])
    canvas.addEventListener(name,e => { if (e.cancelable) e.preventDefault() },{passive:false})
  canvas.style.cursor = 'crosshair'
  canvas.style.boxShadow = '0 0 0 3px #31162f'
  const lines:number[][] = []
  let ink = 0, count = 0, saved = 0, active:number|undefined
  const palette = document.createElement('div')
  palette.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;justify-content:center'
  const status = document.createElement('div')
  status.setAttribute('role','status')
  function button(text:string) {
    const b = document.createElement('button')
    b.type = 'button'
    b.textContent = text
    b.style.margin = '5px 3px'
    return b
  }
  colors.forEach(([name,color],index) => {
    const swatch = button('')
    swatch.dataset.ink = String(index)
    swatch.setAttribute('aria-label',name)
    swatch.style.cssText = 'width:44px;padding:0;margin:5px 0;color:white;text-shadow:1px 1px #31162f;background:'+color
    swatch.onclick = () => { ink = index; updateInk() }
    palette.append(swatch)
  })
  function updateInk() {
    palette.querySelectorAll('button').forEach((swatch,i) => {
      swatch.textContent = i === ink ? '✓' : ''
      swatch.setAttribute('aria-pressed',String(i===ink))
    })
  }
  const undo = button('Undo'), clear = button('Clear'), send = button('Send drawing')
  undo.dataset.undo = clear.dataset.clear = send.dataset.sendDrawing = ''
  const full = () => lines.length >= maxStrokes || count >= maxPoints
  function refresh() {
    paint(lines)
    send.disabled = undo.disabled = clear.disabled = !count || active !== undefined
    status.textContent = full() && active === undefined ? 'Out of ink! Undo a stroke or send your drawing.' : ''
  }
  undo.onclick = () => {
    const last = lines.pop()
    if (last) count -= (last.length-1)/2
    refresh()
    save()
  }
  clear.onclick = () => { lines.length = count = 0; refresh() }
  send.onclick = () => { if (count && active === undefined) submit(JSON.stringify(lines)) }
  function save() {
    saved = performance.now()
    if (count) draft?.(JSON.stringify(lines))
  }
  function point(e:PointerEvent) {
    if (e.pointerId !== active || count >= maxPoints) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const x = Math.round(Math.max(2,Math.min(width-2,(e.clientX-rect.left)*width/rect.width)))
    const y = Math.round(Math.max(2,Math.min(height-2,(e.clientY-rect.top)*height/rect.height)))
    const line = lines[lines.length-1]
    if (x === line[line.length-2] && y === line[line.length-1]) return
    line.push(x,y)
    count++
    refresh()
    if (draft && performance.now()-saved > 1000) save()
  }
  canvas.onpointerdown = e => {
    if (active !== undefined || e.button !== 0 || full()) return
    canvas.setPointerCapture(e.pointerId)
    active = e.pointerId
    lines.push([ink])
    point(e)
  }
  canvas.onpointermove = point
  function finish(e:PointerEvent) {
    if (active !== e.pointerId) return
    if (e.type === 'pointerup') point(e)
    if (lines[lines.length-1].length === 1) lines.pop()
    active = undefined
    refresh()
    save()
  }
  canvas.onpointerup = canvas.onpointercancel = canvas.onlostpointercapture = finish
  updateInk()
  refresh()
  root.append(canvas,palette,status,undo,clear,send)
}

/** A drawing pad. An unfinished drawing counts when the time runs out. timeout stands in for a blank page. */
export function drawStep({seconds,timeout}:{seconds:number; timeout?:()=>string}) {
  return defineStep<Question,string>({
    seconds,timeout,
    valid:(answer):answer is string=>valid(answer),
    phone(root,prompt,submit,draft) {
      showQuestion(root,prompt)
      compose(root,submit,draft)
    },
    card
  })
}
