import type { RoundDefinition } from '../../core/round'
import { graphemes } from '../../core/net/room'
import manifest from './game.json'
import { prompts } from './prompts'
import { portraits, paintFace } from './portraits'
import { open, openPhoto, photoLimit, sheet, validPicture, selfie } from './picture'
import { createEditor } from './editor'
import { side } from './warp'

export { photoLimit, prompts, validPicture }

export const masks = new Map([
  ['😱', 'Horrified'], ['🤩', 'Starstruck'], ['🤨', 'Suspicious'], ['🥸', 'Undercover'],
  ['😴', 'Asleep'], ['🤯', 'Mind blown'], ['🤪', 'Totally silly'], ['😎', 'Too cool'],
  ['🥳', 'Party time'], ['🙄', 'Not impressed'], ['😇', 'Innocent'], ['🤢', 'Queasy'],
])
// Each player's card is its own rival paper.
const papers = ['The Sofa Times','The Daily Giggle','The Couch Chronicle','The Snack Gazette','The Pajama Post',
  'The Nap Tribune','The Cookie Courier','The Silly Herald','The Sock Bulletin','The Kitchen Star']
// Small print on the big page. It jokes about the newspaper, never about a person or a face.
export const smallPrint = ['Experts are baffled.','Weather: sunny, with a chance of giggles.','More on pages 2, 3 and 97.',
  'The cat declined to comment.','Scientists are taking notes.','Local goose demands answers.','Free sock inside.',
  'Printed on real pretend paper.','Tomorrow: soup.','This story is still developing. So is the photo.',
  'Our reporter dropped his sandwich.','Crossword cancelled due to excitement.']
/** Ten players get ten different lines, and an encore repeats its own. */
export const printLine = (seat:number,step:number) => smallPrint[(seat-1+step*3)%smallPrint.length]
const quips = ['I regret nothing.','No comment!','It was the cat.','I was told there’d be cake.','My good side!',
  'Ask my lawyer. He’s six.','I can explain…','Worth it.','This is my serious face.','I woke up like this.',
  'Mom, I’m famous!','Nobody saw that, right?','I blame the dog.','Best. Day. Ever.','Send snacks.','Wait, what?']

export const captionLimit = 40

/** The tidy caption, '' when blank or null when it cannot be printed. Follows the player name rules. */
export function captionText(value:unknown):string|null {
  if (typeof value !== 'string' || value.length > 512) return null
  const clean = value.normalize('NFC').replace(/[\s\u0000-\u001F\u007f-\u009F]+/gu,' ')
    .replace(/[\u202A-\u202E\u2066-\u2069]/gu,'').trim()
  if (graphemes(clean).length > captionLimit || clean.length > 320 ||
    /(?:\d{1,3}\.){3}\d{1,3}|::|(?:[\da-f]{1,4}:){3,}/i.test(clean)) return null
  // Stacked accents could spill over the rest of the page.
  return /\p{M}{4}/u.test(clean) ? null : clean
}

let deck:number[] = [], last = -1
/** Shuffled once per page load. Every prompt runs before the deck is dealt again. */
export function dealPrompt() {
  if (!deck.length) {
    deck = prompts.map((_,i) => i)
    for (let i=deck.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1))
      ;[deck[i],deck[j]] = [deck[j],deck[i]]
    }
    if (deck.at(-1) === last) deck.unshift(deck.pop()!)
  }
  return last = deck.pop()!
}

/**
 * An entry is a face or JPEG, optionally followed by a line break and a caption.
 * In the last round a face reworked from round two starts with 2| so the TV can show both.
 */
function read(entry:string):[picture:string, caption:string, from:number] {
  const from = /^[1-9]\|/.test(entry) ? Number(entry[0]) : 0
  if (from) entry = entry.slice(2)
  const cut = entry.indexOf('\n')
  return cut < 0 ? [entry,'',from] : [entry.slice(0,cut),entry.slice(cut+1),from]
}
const stepOf = (variant:string) => Number(variant.split('/')[1]) || 1

function valid(entry:string,_prompt:string,variant = '') {
  if (typeof entry !== 'string' || entry.length > photoLimit+512) return false
  const [picture,caption,from] = read(entry), step = stepOf(variant)
  if (from && (step !== manifest.rounds || from >= step)) return false
  return (masks.has(picture) || validPicture(picture)) && (!entry.includes('\n') || caption !== '' && captionText(caption) === caption)
}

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

/** One rival newspaper on the TV. The finished face is its front page photo. */
function frontPage(entry:string,seat:number) {
  const [picture,quote] = read(entry)
  const page = make('figure','frontPage'), photo = make('div','photo'), words = make('figcaption','caption')
  if (masks.has(picture)) {
    photo.classList.add('face')
    photo.textContent = picture
    photo.setAttribute('role','img')
    photo.setAttribute('aria-label',masks.get(picture)!)
  } else if (validPicture(picture)) {
    const image = new Image(side,side)
    image.alt = 'Front page photo'
    image.src = picture
    photo.append(image)
  }
  words.textContent = quote && '“'+quote+'”'
  words.classList.toggle('long',quote.length > 22)
  page.append(make('div','masthead',papers[(seat-1)%papers.length]),photo,words)
  return page
}

// The TV's own copy of this match's pictures, by seat and round. A player can only ever call up their own.
const printed = new Map<string,string>()

// Finished faces from this match, by round. They live in this phone's memory and nowhere else.
const album = new Map<number,string>()

// Android may close the whole browser while the camera is open, and the new page starts from nothing.
// This local note stores only the prompt variant or 'lost'. Android can discard sessionStorage.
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

export const round:RoundDefinition = {
  anonymousLabel:'Edition',
  showLabel:'Front page',
  timeoutMessage:'Time’s up! An emoji took your place. Your photo stayed private.',
  cleanup() {
    album.clear()
    printed.clear()
    shooting = false
  },
  timeout() {
    // Never submit a player's unfinished draft or pick a previous photo for them.
    return [...masks.keys()][Math.floor(Math.random()*masks.size)]
  },
  create(_players,n) {
    const index = dealPrompt(), prompt = prompts[index]
    const step = (n-1)%manifest.rounds+1, final = step === manifest.rounds
    if (step === 1) printed.clear()
    return {
      title: prompt, seconds:90,
      // The phone learns which round of the match this is. The last one offers its earlier faces.
      variant: index+'/'+step,
      prompt: () => prompt,
      brief: n === 1 ? [
        '🤳 Take a selfie, pick a photo or borrow a famous face.',
        '🫠 Then stretch it, swirl it, draw on it and dress it up!',
        '💛 Only use pictures of people who are happy to be on TV.'
      ] : final ? [
        '🗞️ Last edition! Start fresh, or rework one of your earlier faces.',
        '📱 This match’s faces are cleared when the match ends.',
        '💛 Only use pictures of people who are happy to be on TV.'
      ] : [
        ['📰 New story! Pull the face that fits.','🎈 Try holding your finger still with Grow, Shrink or Swirl.'],
        ['📰 Stop the presses! We need another face.','👑 Stickers can be dragged, turned and stretched.']
      ][step%2],
      recap: ['💛 Only use pictures of people who are happy to be on TV.','⏰ Out of time? We’ll use an emoji. Only you can send your photo.'],
      coach: 'Hold to grow, shrink or swirl • Camera trouble? Try Gallery • Time’s up? We pick an emoji.',
      voteCoach: 'Pick your favourite. Not your own, nice try!',
      suspense: 'And the front page goes to…',
      nudge:names=>'Still editing • '+names+' • Ask the host for extra time.',
      nudgeAfter:65,
      question: 'Which face belongs on the front page?',
      aloud: {write:prompt},
      reveal: 'In today’s news: '+prompt,
    }
  },
  valid,
  card(root,entry,_volume,variant = '') {
    const card = root.closest<HTMLElement>('[data-seat]'), tv = root.closest<HTMLElement>('#partyRound')
    const seat = Number(card?.dataset.seat) || 1
    const position = Number(card?.dataset.position) || seat
    root.append(frontPage(entry,position))
    if (!card || !tv) return
    // Before the vote every paper lies rolled up on the doorstep, then opens in the middle of the TV.
    // The winner opens once more after the result.
    const encore = tv.dataset.phase === 'result', index = parseInt(variant), step = stepOf(variant)
    const [picture,,from] = read(entry), before = printed.get(seat+'/'+from)
    if (validPicture(picture)) printed.set(seat+'/'+step,picture)
    card.classList.toggle('rolled',!encore)
    let stage:HTMLElement|undefined, timer = 0, done:(() => void)|undefined
    function stop() {
      clearTimeout(timer)
      stage?.remove()
      card!.classList.remove('rolled')
      done?.()
    }
    return { stop, show:() => new Promise<void>(finish => {
      done = finish
      stage = make('div',encore ? 'doorstep extra' : 'doorstep')
      const page = frontPage(entry,position)
      page.querySelector('.masthead')!.after(make('div','smallPrint',printLine(position,step)),make('div','headline',prompts[index] ?? ''))
      page.append(make('div','byline',encore ? card.querySelector('header b')?.textContent ?? '' : 'Edition '+position))
      if (from && before) {
        const snapshot = make('div','before'), old = new Image(side,side)
        old.src = before
        old.alt = 'The same face in round '+from
        snapshot.append(old,make('span','','BEFORE'))
        page.append(snapshot)
      }
      stage.append(page)
      tv.append(stage)
      timer = window.setTimeout(stop,tv.classList.contains('dense') && !encore ? 2100 : 3200)
    }) }
  },
  compose(root,prompt,submit,variant = '') {
    const step = stepOf(variant)
    if (step === 1) album.clear()

    const title = make('h2','headline',prompt)
    const picker = make('div','picker'), studio = make('div','studio'), quote = make('div','quote'), finish = make('div','finish')
    const status = make('p','status')
    status.setAttribute('role','status')
    const editor = createEditor()
    // from is the round of the earlier face in the editor, or 0 for a fresh start.
    let generation = 0, from = 0
    // A phone that lost a photo to its camera gets Gallery first from then on, until a selfie works.
    const question = 'camera/'+variant, left = shooting ? '' : note()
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
      studio.hidden = print.hidden = !editing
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
    if (step === manifest.rounds) for (const [n,face] of album) {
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
        album.set(step,picture)
        submit((from ? from+'|' : '')+picture+(words && '\n'+words))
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
    studio.append(editor.root)
    root.append(title,picker,studio)
    show(false)
    if (left === question) status.textContent = 'Photo lost. Use your camera app, then Gallery.'
    return () => {
      generation++
      stopCamera?.()
      editor.stop()
      delete root.dataset.step
    }
  },
}
