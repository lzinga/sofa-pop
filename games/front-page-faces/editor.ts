import { framing, type Crop } from './crop'
import { blankField, copyField, dab, distort, drag, join, render, side, whole,
  type Box, type Brush, type Effect, type Field, type Pixels } from './warp'
import { stamps, stick, type Stamp, type Sticker } from './stickers'
import { encode, sheet } from './picture'

/** Everything needed to show one moment of the edit. Never changed once it is in the undo list. */
interface State {
  from:Pixels        // what the current run of warps started with
  field?:Field       // and how far it has been warped
  pixels:Pixels      // the result
  ink?:Pixels
  stickers:Sticker[] // still loose on top
}
type Tool = Brush|'draw'|'sticker'|'magic'
type Point = {x:number;y:number}

const undoSteps = 14
const tools:[Tool|'undo',string,string][] = [
  ['smudge','👆','Smudge'],['grow','🎈','Grow'],['shrink','🐜','Shrink'],['swirl','🌀','Swirl'],
  ['draw','🖍️','Draw'],['sticker','👑','Stickers'],['magic','✨','Magic'],['undo','↩️','Undo'],
]
const magic:[Effect,string,string][] = [['head','🎃','Big Head'],['eyes','👀','Bug Eyes'],['squish','🥞','Squish'],['funhouse','🎪','Funhouse']]
const inks:[string,string][] = [['#1c1420','Black'],['#ffffff','White'],['#e8203f','Red'],['#ffd21f','Yellow'],['#1fa95b','Green'],['#1f7fe0','Blue'],['#f36bb4','Pink']]
const radius = {big:104,small:56}, pen = {big:30,small:11}
const knob = 24, trash = 24

function el<K extends keyof HTMLElementTagNameMap>(tag:K,name:string,parent?:HTMLElement) {
  const node = document.createElement(tag)
  node.className = name
  parent?.append(node)
  return node
}
function press(parent:HTMLElement,icon:string,label:string,run:()=>void,caption = false) {
  const button = el('button','',parent)
  button.type = 'button'
  button.setAttribute('aria-label',label)
  const picture = el('span','icon',button)
  picture.textContent = icon
  if (caption) el('span','name',button).textContent = label
  button.onclick = run
  return button
}

/** A square picture and a one-thumb toolbar. Everything happens on this phone. */
export function createEditor() {
  const root = el('div','editor'), frame = el('div','canvas',root), panel = el('div','easel',root)
  const view = el('canvas','',frame)
  view.width = view.height = side
  view.setAttribute('role','img')
  view.setAttribute('aria-label','Your picture')
  const paper = sheet()
  const screen = view.getContext('2d')!, page = paper.getContext('2d',{willReadFrequently:true})!
  screen.lineJoin = screen.lineCap = page.lineJoin = page.lineCap = 'round'

  let now:State|undefined, first:State|undefined, history:{state:State;position?:Crop;first?:State}[] = []
  let tool:Tool = 'smudge', wide = true, color = inks[2][0], stamp:Stamp = stamps[0]
  let chosen = -1 // the loose sticker with handles
  let ticket = 0

  // One finger at a time. Moves wait here until the next frame.
  let touch:{id:number; at:Point; queue:Point[]; saved:boolean; time:number;
    grab?:{kind:'move'|'turn'; dx:number; dy:number; scale:number; angle:number}}|undefined

  const buttons = new Map<string,HTMLButtonElement>()
  const bar = el('div','bar',panel)
  bar.setAttribute('role','group')
  bar.setAttribute('aria-label','Tools')
  for (const [id,icon,label] of tools) {
    const button = press(bar,icon,label,() => id === 'undo' ? undo() : pick(id),true)
    button.dataset.tool = id
    buttons.set(id,button)
  }
  const options = el('div','options',panel)
  options.setAttribute('role','group')
  options.setAttribute('aria-label','Options')

  function sizes(parent:HTMLElement) {
    for (const big of [false,true]) {
      const button = press(parent,'',big ? 'Big brush' : 'Small brush',() => { wide = big; menu() })
      button.dataset.size = big ? 'big' : 'small'
      button.setAttribute('aria-pressed',String(wide === big))
    }
  }
  function menu() {
    const scroll = options.scrollLeft
    options.replaceChildren()
    options.dataset.for = tool
    for (const [id,button] of buttons) if (id !== 'undo') button.setAttribute('aria-pressed',String(id === tool))
    if (tool === 'sticker') for (const s of stamps) {
      const button = press(options,'',s.label,() => { stamp = s; place(s.at[0],s.at[1]); paint() })
      button.dataset.stamp = s.id
      const icon = el('canvas','',button), c = icon.getContext('2d')!
      icon.width = icon.height = 96
      const scale = 88/Math.max(s.w,s.h)
      stick(c,{stamp:s,x:48,y:48,scale,angle:0})
    }
    else if (tool === 'magic') for (const [id,icon,label] of magic)
      press(options,icon,label,() => trick(id),true).dataset.effect = id
    else {
      sizes(options)
      if (tool === 'draw') for (const [value,label] of inks) {
        const button = press(options,'',label,() => { color = value; menu() })
        button.dataset.ink = value
        button.style.setProperty('--ink-color',value)
        button.setAttribute('aria-pressed',String(value === color))
      }
    }
    options.scrollLeft = scroll
  }
  function pick(next:Tool) {
    lift()
    tool = next
    chosen = -1
    options.scrollLeft = 0
    menu()
    paint()
  }

  const cropPanel=el('div','cropPanel',panel)
  cropPanel.hidden=true
  let photo:HTMLCanvasElement|undefined,position:Crop|undefined
  // Real photos keep ink and stickers in screen coordinates. Only the photo underneath moves.
  let ink:CanvasRenderingContext2D|undefined
  function decorations(c:CanvasRenderingContext2D){
    if(ink)c.drawImage(ink.canvas,0,0)
    for(const s of now?.stickers ?? [])stick(c,s)
  }
  function restore(){
    if(!now)return
    page.putImageData(image(now.pixels),0,0)
    if(now.ink)ink!.putImageData(image(now.ink),0,0)
    else ink?.clearRect(0,0,side,side)
    chosen=-1
    paint()
  }
  const crop=framing(view,cropPanel,()=>{
    if(now?.field){
      const base=screen.getImageData(0,0,side,side).data as Pixels
      const warped=screen.createImageData(side,side)
      render(base,warped.data as Pixels,now.field,whole)
      screen.putImageData(warped,0,0)
    }
    decorations(screen)
  },()=>{
    if(position)save()
    position=crop.close()
    page.drawImage(view,0,0)
    const pixels=page.getImageData(0,0,side,side).data as Pixels
    first={from:pixels,pixels,stickers:[]}
    now={...now!,from:pixels,pixels:now?.field ? pixels.slice() : pixels}
    show(whole)
    bar.hidden=options.hidden=false
    pick('smudge')
  })
  function reframe(){
    if(!photo)return
    lift()
    bar.hidden=options.hidden=true
    crop.start(photo,position)
  }

  const image = (pixels:Pixels) => new ImageData(pixels,side,side)
  function save() {
    if (!now) return
    history.push({state:now,first,position})
    if (history.length > (photo ? 5 : undoSteps)) history.shift()
    // Offsets are large. Older steps keep only their picture, which restores just as exactly.
    const old = !photo ? history.at(-5)?.state : undefined
    if (old?.field) { old.from = old.pixels; old.field = undefined }
    buttons.get('undo')!.disabled = false
  }
  function undo() {
    lift()
    const before = history.pop()
    if (!before) return
    now=before.state
    first=before.first
    position=before.position
    buttons.get('undo')!.disabled = !history.length
    restore()
  }
  /** Press the loose stickers into the picture, so they stretch and smudge with everything else. */
  function flat(state:State):Pixels {
    if (!state.stickers.length) return state.pixels
    for (const s of state.stickers) stick(page,s)
    return page.getImageData(0,0,side,side).data as Pixels
  }
  function warpable(state:State):State {
    if(photo)return {...state,field:state.field ? copyField(state.field) : blankField(),pixels:state.pixels.slice()}
    if (state.field && !state.stickers.length)
      return {...state,field:copyField(state.field),pixels:state.pixels.slice()}
    const from = flat(state)
    return {from,field:blankField(),pixels:from.slice(),stickers:[]}
  }
  function drawable(state:State):State {
    if(photo)return {...state}
    const pixels = flat(state)
    return {from:pixels,pixels,stickers:[]}
  }
  /** The first real change of a touch makes one undo step. */
  function change(make:(s:State)=>State) {
    if (!now || touch?.saved) return
    save()
    now = make(now)
    if (touch) touch.saved = true
  }

  function paint(cursor?:Point) {
    screen.drawImage(paper,0,0)
    if (!now) return
    decorations(screen)
    const s = now.stickers[chosen]
    if (tool === 'sticker' && s) {
      const [turn,bin] = handles(s)
      screen.save()
      screen.translate(s.x,s.y)
      screen.rotate(s.angle)
      screen.setLineDash([10,9])
      screen.lineWidth = 4
      screen.strokeStyle = '#fff'
      screen.shadowColor = '#000'
      screen.shadowBlur = 5
      const w = s.stamp.w*s.scale+10, h = s.stamp.h*s.scale+10
      screen.strokeRect(-w/2,-h/2,w,h)
      screen.restore()
      for (const [p,fill,mark] of [[turn,'#12a594','⤡'],[bin,'#d3254d','✕']] as const) {
        screen.beginPath()
        screen.arc(p.x,p.y,knob,0,7)
        screen.fillStyle = fill
        screen.fill()
        screen.lineWidth = 5
        screen.strokeStyle = '#fff'
        screen.stroke()
        // Plain lines look the same on every phone.
        screen.beginPath()
        if (mark === '✕') { screen.moveTo(p.x-8,p.y-8); screen.lineTo(p.x+8,p.y+8); screen.moveTo(p.x+8,p.y-8); screen.lineTo(p.x-8,p.y+8) }
        else {
          screen.moveTo(p.x-9,p.y-9); screen.lineTo(p.x+9,p.y+9)
          screen.moveTo(p.x-9,p.y); screen.lineTo(p.x-9,p.y-9); screen.lineTo(p.x,p.y-9)
          screen.moveTo(p.x+9,p.y); screen.lineTo(p.x+9,p.y+9); screen.lineTo(p.x,p.y+9)
        }
        screen.stroke()
      }
    }
    if (cursor && tool !== 'sticker' && tool !== 'magic') {
      const r = tool === 'draw' ? pen[wide ? 'big' : 'small']/2 : radius[wide ? 'big' : 'small']*.72
      for (const [width,style] of [[6,'#0006'],[3,'#fff']] as const) {
        screen.beginPath()
        screen.arc(cursor.x,cursor.y,r,0,7)
        screen.lineWidth = width
        screen.strokeStyle = style
        screen.stroke()
      }
    }
  }

  // Stickers
  /** The turn-and-resize handle and the bin. Both stay on the picture even when the sticker does not. */
  function handles(s:Sticker):[Point,Point] {
    const cos = Math.cos(s.angle), sin = Math.sin(s.angle)
    const w = s.stamp.w*s.scale/2+16, h = s.stamp.h*s.scale/2+16
    const keep = (n:number) => Math.max(knob+3,Math.min(side-knob-3,n))
    const corner = (x:number,y:number) => ({x:keep(s.x+x*cos-y*sin),y:keep(s.y+x*sin+y*cos)})
    return [corner(w,h),corner(-w,-h)]
  }
  function under(p:Point) {
    for (let i=now!.stickers.length-1;i>=0;i--) {
      const s = now!.stickers[i], cos = Math.cos(-s.angle), sin = Math.sin(-s.angle)
      const dx = p.x-s.x, dy = p.y-s.y
      if (Math.abs(dx*cos-dy*sin) < Math.max(34,s.stamp.w*s.scale/2) &&
        Math.abs(dx*sin+dy*cos) < Math.max(34,s.stamp.h*s.scale/2)) return i
    }
    return -1
  }
  const loose = (s:State):State => ({...s,stickers:s.stickers.map(k => ({...k}))})
  function place(x:number,y:number) {
    if (!now) return
    change(loose)
    // Plenty for one face. The oldest ones become part of the picture.
    if (now.stickers.length >= 24) {
      if(photo)now.stickers.shift()
      else now = {...drawable(now),stickers:[]}
    }
    now.stickers.push({stamp,x,y,scale:1,angle:0})
    chosen = now.stickers.length-1
  }
  function grab(p:Point) {
    const s = now!.stickers[chosen], reach = Math.max(knob+6,26*side/view.getBoundingClientRect().width)
    if (s) {
      const [turn,bin] = handles(s)
      const far = (q:Point) => Math.hypot(p.x-q.x,p.y-q.y)
      if (Math.min(far(turn),far(bin)) < reach) {
        if (far(bin) < far(turn)) {
          change(loose)
          now!.stickers.splice(chosen,1)
          chosen = -1
          return
        }
        touch!.grab = {kind:'turn',dx:p.x-s.x,dy:p.y-s.y,scale:s.scale,angle:s.angle}
        return
      }
    }
    chosen = under(p)
    if (chosen < 0) place(p.x,p.y)
    const held = now!.stickers[chosen]
    touch!.grab = {kind:'move',dx:p.x-held.x,dy:p.y-held.y,scale:held.scale,angle:held.angle}
  }
  function carry(p:Point) {
    const g = touch!.grab
    if (!g) return
    change(loose)
    const s = now!.stickers[chosen]
    if (g.kind === 'move') {
      s.x = Math.max(0,Math.min(side,p.x-g.dx))
      s.y = Math.max(0,Math.min(side,p.y-g.dy))
      return
    }
    const dx = p.x-s.x, dy = p.y-s.y
    s.scale = Math.max(.3,Math.min(3.2,g.scale*Math.hypot(dx,dy)/Math.max(20,Math.hypot(g.dx,g.dy))))
    s.angle = g.angle+Math.atan2(dy,dx)-Math.atan2(g.dy,g.dx)
  }

  // Brushes
  const brush = ():Brush|undefined => tool === 'draw' || tool === 'sticker' || tool === 'magic' ? undefined : tool
  function show(box:Box|undefined) {
    if (!box || !now?.field) return
    render(now.from,now.pixels,now.field,box)
    page.putImageData(image(now.pixels),0,0,box.left,box.top,box.right-box.left,box.bottom-box.top)
  }
  function line(a:Point,b:Point) {
    if(photo && !ink){
      ink=sheet().getContext('2d')!
      ink.lineJoin=ink.lineCap='round'
    }
    const target=ink ?? page
    target.lineWidth = pen[wide ? 'big' : 'small']
    target.strokeStyle = color
    target.beginPath()
    target.moveTo(a.x,a.y)
    target.lineTo(b.x,b.y+.01)
    target.stroke()
  }
  function step(time:number) {
    if (!touch || !now) return
    const kind = brush(), points = touch.queue.splice(0), r = radius[wide ? 'big' : 'small']
    let box:Box|undefined
    for (const p of points) {
      if (tool === 'draw') { change(drawable); line(touch.at,p) }
      else if (tool === 'sticker') carry(p)
      else if (kind === 'smudge' && Math.hypot(p.x-touch.at.x,p.y-touch.at.y) > 0) {
        change(warpable)
        const moved = drag(now.field!,touch.at.x,touch.at.y,p.x,p.y,r)
        if (moved) box = join(box,moved)
      }
      touch.at = p
    }
    if (kind && kind !== 'smudge') {
      // Keep growing for as long as the finger stays down.
      const seconds = Math.min(.05,Math.max(0,(time-touch.time)/1000))
      change(warpable)
      box = dab(now.field!,kind,touch.at.x,touch.at.y,r,seconds*(kind === 'swirl' ? 4 : kind === 'grow' ? 1.9 : 2.4))
    }
    touch.time = time
    show(box)
    paint(touch.at)
  }
  function tick(time:number) {
    if (!touch) return
    step(time)
    ticket = requestAnimationFrame(tick)
  }
  function lift() {
    if (!touch) return
    cancelAnimationFrame(ticket)
    step(touch.time)
    if (tool === 'draw' && now && touch.saved){
      if(ink)now.ink=ink.getImageData(0,0,side,side).data as Pixels
      else now.from = now.pixels = page.getImageData(0,0,side,side).data as Pixels
    }
    touch = undefined
    paint()
  }
  function trick(effect:Effect) {
    if (!now) return
    lift()
    change(warpable)
    distort(now.field!,effect)
    show(whole)
    paint()
    frame.classList.remove('boing')
    void frame.offsetWidth
    frame.classList.add('boing')
  }

  function where(e:PointerEvent):Point {
    // Measured every time, because the phone may have been turned.
    const box = view.getBoundingClientRect()
    return {x:(e.clientX-box.left)*side/box.width,y:(e.clientY-box.top)*side/box.height}
  }
  view.onpointerdown = e => {
    if (!now || touch || e.button) return
    e.preventDefault()
    if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur()
    if (!crop.active && tool === 'magic') return
    try { view.setPointerCapture(e.pointerId) } catch { /* The finger has already gone. */ }
    if(crop.active)return crop.down(e.pointerId,where(e))
    const at = where(e), kind = brush()
    touch = {id:e.pointerId,at,queue:[],saved:false,time:performance.now()}
    if (tool === 'draw') { change(drawable); line(at,at) }
    else if (tool === 'sticker') grab(at)
    else if (kind && kind !== 'smudge') {
      // Even a quick tap has to be worth a giggle.
      change(warpable)
      show(dab(now.field!,kind,at.x,at.y,radius[wide ? 'big' : 'small'],kind === 'swirl' ? .7 : .3))
    }
    paint(at)
    ticket = requestAnimationFrame(tick)
  }
  view.onpointermove = e => { if(crop.active)return crop.move(e.pointerId,where(e)); if (e.pointerId === touch?.id) touch.queue.push(where(e)) }
  view.onpointerup = view.onpointercancel = view.onlostpointercapture = e => { crop.up(e.pointerId); if (e.pointerId === touch?.id) lift() }
  view.oncontextmenu = e => e.preventDefault()
  // iPhones need this as well as touch-action, or the page scrolls, zooms or refreshes under the finger.
  for (const name of ['touchstart','touchmove','touchend'])
    view.addEventListener(name,e => { if (e.cancelable) e.preventDefault() },{passive:false})
  menu()

  return {
    root,
    /** Start with a new picture. This forgets the undo list. */
    reframe,
    load(source:CanvasImageSource,isPhoto=false) {
      crop.close()
      position=undefined
      ink=undefined
      photo=isPhoto && source instanceof HTMLCanvasElement ? source : undefined
      bar.hidden=options.hidden=false
      touch = undefined
      cancelAnimationFrame(ticket)
      page.drawImage(source,0,0,side,side)
      const pixels = page.getImageData(0,0,side,side).data as Pixels
      now = first = {from:pixels,pixels,stickers:[]}
      history = []
      chosen = -1
      tool = 'smudge'
      wide = true
      buttons.get('undo')!.disabled = true
      menu()
      if(photo)reframe()
      else paint()
    },
    /** Back to the untouched picture. Undo brings the edits back. */
    restart() {
      if (!now || !first || !history.length && now === first) return
      lift()
      if (now.pixels === first.pixels && !now.stickers.length && !now.ink) return
      save()
      now = {from:first.pixels,pixels:first.pixels,stickers:[]}
      restore()
    },
    /** Give memory back before the camera opens. The picture stays, the undo list does not. */
    rest() {
      lift()
      history = []
      buttons.get('undo')!.disabled = true
      if (now && !photo) now = {from:now.pixels,pixels:now.pixels,stickers:now.stickers}
    },
    /** The picture as the player sees it, without handles. */
    canvas() {
      lift()
      const out = sheet(), c = out.getContext('2d')!
      if(crop.active){c.drawImage(view,0,0);return out}
      c.drawImage(paper,0,0)
      c.lineJoin = c.lineCap = 'round'
      decorations(c)
      return out
    },
    picture() { return encode(this.canvas()) },
    get ready() { return !!now },
    stop() {
      photo=undefined
      ink=undefined
      crop.close()
      cancelAnimationFrame(ticket)
      touch = now = first = undefined
      history = []
    }
  }
}
