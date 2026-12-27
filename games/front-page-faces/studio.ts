import type { StepSpec } from '../../core/steps/step'
import { createEditor } from './editor'
import { lastEdition, masks, type Assignment, type FrontPage } from './entry'
import { open, openPhoto, selfie, sheet } from './picture'
import { paintFace, portraits } from './portraits'
import { captionLimit, captionText, quips } from './quote'
import { side } from './warp'

function make<K extends keyof HTMLElementTagNameMap>(tag:K,name:string,text='') {
  const el = document.createElement(tag)
  el.className = name
  el.textContent = text
  return el
}
function button(label:string,name = '') {
  const el = make('button',name,label)
  el.type = 'button'
  return el
}

// Finished faces from this match, by round. They live in this phone's memory and nowhere else.
const album = new Map<number,string>()

// Android may close the whole browser while the camera is open, and the new page starts from nothing.
// This local note stores only the question or 'lost'. Android can discard sessionStorage.
let shooting = false
function note(value?:string) {
  try {
    // Practice shows several phones in one browser. Each has its own note.
    const cameraNote = 'sofapop-camera'+(new URLSearchParams(location.search).get('practice') ?? '')
    if (value === undefined) return localStorage.getItem(cameraNote) ?? ''
    if (value) localStorage.setItem(cameraNote,value); else localStorage.removeItem(cameraNote)
  } catch {}
  return ''
}

/** The match is over, or a new one starts. */
export function forgetFaces() {
  album.clear()
  shooting = false
}

/** The phone: pick a picture, bend it out of shape and add a quote. */
export const studio:StepSpec<Assignment,FrontPage>['phone'] = (root,{question:headline,edition},submit) => {
  if (edition === 1) album.clear()

  const title = make('h2','headline',headline)
  const picker = make('div','picker'), desk = make('div','studio'), quote = make('div','quote'), finish = make('div','finish')
  const status = make('p','status')
  status.setAttribute('role','status')
  const editor = createEditor()
  // from is the round of the earlier face in the editor, or 0 for a fresh start.
  let generation = 0, from = 0
  // A phone that lost a photo to its camera gets Gallery first from then on, until a selfie works.
  const question = 'camera/'+edition+'/'+headline, left = shooting ? '' : note()
  let weak = !!left
  if (weak) note('lost')
  function camera(open:boolean) {
    if (!open && !shooting) return
    shooting = open
    note(open ? question : weak ? 'lost' : '')
  }

  // Pictures to start from
  function show(editing:boolean) {
    picker.hidden = editing
    desk.hidden = print.hidden = !editing
    root.dataset.step = editing ? 'edit' : 'pick'
    back.hidden = editing || !editor.ready
    if (!editing && editor.ready) {
      back.querySelector('canvas')?.remove()
      back.prepend(editor.canvas())
    }
    // Next to the buttons it is about, and never above the picture, which would move under the finger.
    if (editing) root.append(status); else title.after(status)
    scrollTo(0,0)
  }
  function edit(source:CanvasImageSource,earlier = 0,isPhoto=false) {
    generation++
    camera(false)
    from = earlier
    status.textContent = ''
    editor.load(source,isPhoto)
    crop.hidden=!isPhoto
    show(true)
    refresh()
  }
  /** Only the latest choice may open the editor. Slow photos must not replace a newer pick. */
  async function develop(load:Promise<CanvasImageSource>,earlier = 0,heic = false) {
    const request = ++generation
    status.textContent = 'Developing your photo…'
    try {
      const source = await load
      if (request === generation) edit(source,earlier,earlier===0)
      return true
    } catch {
      if (request === generation) status.textContent = heic ? 'This photo type won’t open. Try a screenshot of it.' :
        'That picture won’t open. Try another one.'
    }
  }
  const back = button('Keep this one','keep')
  back.onclick = () => { generation++; status.textContent = ''; show(true) }
  const sources = make('div','sources')
  let stopCamera: (()=>void)|undefined
  for (const takesSelfie of weak ? [false,true] : [true,false]) {
    const file = document.createElement('input')
    file.type = 'file'
    file.accept = 'image/*'
    file.hidden = true
    if (takesSelfie) file.setAttribute('capture','user')
    const pick = button(takesSelfie ? 'Take selfie' : 'Gallery')
    if (weak && takesSelfie) pick.dataset.second = ''
    pick.onclick = () => {
      camera(takesSelfie)
      if (takesSelfie) editor.rest()
      // Hosted phones can take a small still without switching to a separate camera app.
      if (takesSelfie && location.protocol==='https:' && typeof navigator.mediaDevices?.getUserMedia==='function') {
        generation++
        status.textContent=''
        picker.hidden=true
        stopCamera=selfie(root,(canvas,error)=>{
          stopCamera=undefined
          picker.hidden=false
          camera(false)
          if(canvas){ weak=false; note(''); edit(canvas,0,true) }
          else if(error)status.textContent='Camera unavailable. Use your camera app, then Gallery.'
        })
        return
      }
      file.click()
    }
    file.addEventListener('cancel',() => camera(false))
    file.onchange = () => {
      const photo = file.files?.[0]
      if (!photo) return camera(false)
      // Read it first. Clearing the field lets the same photo be chosen again.
      // Opening a selfie takes memory too, so the note stays until that is over.
      void develop(openPhoto(photo),0,/hei[cf]/i.test(photo.type+photo.name)).then(opened => {
        camera(false)
        // The camera works on this phone after all.
        if (opened && takesSelfie && weak) { weak = false; note('') }
      })
      file.value = ''
    }
    sources.append(file,pick)
  }
  const earlier = make('div','earlier')
  if (edition === lastEdition) for (const [n,face] of album) {
    const pick = button(''), image = new Image()
    image.src = face
    image.alt = ''
    pick.dataset.earlier = String(n)
    pick.setAttribute('aria-label','Your face from round '+n)
    pick.append(image)
    pick.onclick = () => void develop(open(face),n)
    earlier.append(pick)
  }
  const faces = make('div','faces')
  for (const [mask,label] of [...portraits.map(p => [p.id,p.label]),...masks]) {
    const pick = button(masks.has(mask) ? mask : '')
    pick.dataset.mask = mask
    pick.setAttribute('aria-label',label)
    if (!masks.has(mask)) {
      const thumb = document.createElement('canvas'), c = thumb.getContext('2d')!
      thumb.width = thumb.height = 180
      c.scale(180/side,180/side)
      paintFace(c,mask)
      pick.append(thumb)
    }
    pick.onclick = () => {
      const canvas = sheet()
      paintFace(canvas.getContext('2d')!,mask)
      edit(canvas)
    }
    faces.append(pick)
  }
  picker.append(back,sources,earlier,faces)

  // Quote and send
  function refresh() {
    const words = captionText(field.value)
    print.disabled = words === null
    if (words === null) status.textContent = 'Keep the quote to '+captionLimit+' characters, with no network addresses.'
    else if (editor.ready) status.textContent = ''
  }
  const field = document.createElement('input')
  field.type = 'text'
  field.autocomplete = 'off'
  field.placeholder = 'Quote'
  field.setAttribute('aria-label','Quote under your picture, up to '+captionLimit+' characters')
  field.setAttribute('enterkeyhint','done')
  field.oninput = refresh
  field.onkeydown = e => { if (e.key === 'Enter') field.blur() }
  const dice = button('🎲')
  dice.setAttribute('aria-label','Surprise me with a quote')
  dice.onclick = () => {
    const fresh = quips.filter(q => q !== field.value)
    field.value = fresh[Math.floor(Math.random()*fresh.length)]
    refresh()
  }
  quote.append(field,dice)
  const print = button('Send to TV')
  print.dataset.print = ''
  print.onclick = () => {
    const words = captionText(field.value)
    if (!editor.ready || words === null) return
    try {
      const picture = editor.picture()
      album.set(edition,picture)
      submit({face:picture,...words && {quote:words},...from && {from}})
    } catch { status.textContent = 'That didn’t print. Please try again.' }
  }
  const swap = button('🖼️'), restart = button('🔄')
  swap.setAttribute('aria-label','Choose another picture')
  swap.dataset.swap = ''
  swap.onclick = () => show(false)
  restart.setAttribute('aria-label','Start over')
  restart.dataset.restart = ''
  restart.onclick = () => editor.restart()
  const crop=button('Crop','reframe')
  crop.onclick=editor.reframe
  finish.append(swap,restart,crop,print)
  editor.root.querySelector('.easel')!.append(quote,finish)
  desk.append(editor.root)
  root.append(title,picker,desk)
  show(false)
  if (left === question) status.textContent = 'Photo lost. Use your camera app, then Gallery.'
  return () => {
    generation++
    stopCamera?.()
    editor.stop()
    delete root.dataset.step
  }
}
