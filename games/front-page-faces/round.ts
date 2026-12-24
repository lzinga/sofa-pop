import type { RoundDefinition } from '../../core/round'

const masks = new Map([
  ['😱', 'Horrified'], ['🤩', 'Starstruck'], ['🤨', 'Suspicious'],
  ['🥸', 'Undercover'], ['😴', 'Asleep'], ['🤯', 'Mind blown'],
])
const limit = 32 * 1024
const headlines = [
  'Family dog elected mayor after promising longer walks',
  'Grandma admits she has been winning at hide-and-seek since 1986',
  'Missing socks found living together in luxury resort',
  'Mystery guest brings fifty pizzas to family dinner',
  'Local toddler sells family car for two jelly beans',
  'Scientists confirm the floor really is lava',
  'Family group chat accidentally printed in Sunday paper',
  'Dad’s first pancake spotted over the next town',
]

function valid(entry:string) {
  if (typeof entry !== 'string' || entry.length > limit) return false
  if (masks.has(entry)) return true
  if (!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(entry)) return false
  // Bound the decoded dimensions too. Canvas encoders write a JPEG frame header before scan data.
  try {
    const bytes = atob(entry.slice(entry.indexOf(',')+1))
    const word = (i:number) => bytes.charCodeAt(i)*256+bytes.charCodeAt(i+1)
    if (word(bytes.length-2) !== 0xffd9) return false
    for (let i=2; i+9<bytes.length && bytes.charCodeAt(i) === 255;) {
      const marker = bytes.charCodeAt(i+1)
      if (marker === 0xc0 || marker === 0xc2) return word(i+5) === 240 && word(i+7) === 240
      if (marker !== 0xdb && marker !== 0xc4 && (marker<0xe0 || marker>0xef)) return false
      i += 2 + word(i+2)
    }
  } catch { return false }
  return false
}

// Re-encode the visible crop locally so neither file metadata nor the full photo leaves the phone.
async function crop(file: File) {
  if (file.size > 25 * 1024 * 1024 || file.type === 'image/svg+xml') throw Error('Unsupported file')
  const image = new Image()
  const url = URL.createObjectURL(file)
  try {
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 240
    const context = canvas.getContext('2d')!
    const {naturalWidth:w, naturalHeight:h} = image
    const size = Math.min(w,h)
    context.fillStyle = '#fff5da'
    context.fillRect(0,0,240,240)
    context.drawImage(image,(w-size)/2,(h-size)/2,size,size,0,0,240,240)
    for (const quality of [.82,.65,.45]) {
      const data = canvas.toDataURL('image/jpeg',quality)
      if (valid(data)) return data
    }
    throw Error('Could not resize photo')
  } finally {
    URL.revokeObjectURL(url)
  }
}

function portrait(entry:string) {
  const frame = document.createElement('div')
  frame.style.cssText = 'display:grid;place-items:center;margin:4px auto;width:104px;height:104px;background:#ffe4ab;border:3px solid #31162f;box-shadow:4px 4px #ff78ae;transform:rotate(-3deg)'
  if (masks.has(entry)) {
    frame.textContent = entry
    frame.setAttribute('role','img')
    frame.setAttribute('aria-label',masks.get(entry)!)
    frame.style.fontSize = '68px'
  } else if (valid(entry)) {
    const image = new Image(98,98)
    image.alt = 'Front page photo'
    image.src = entry
    frame.append(image)
  }
  return frame
}

export const round:RoundDefinition = {
  create(_players,n) {
    const headline = headlines[Math.max(n-1,0) % headlines.length]
    return {
      title: headline,
      prompt: () => headline,
      question: 'Which reaction belongs on the front page?',
      reveal: 'The Family Gazette • '+headline,
    }
  },
  valid,
  card(root,entry) { root.append(portrait(entry)) },
  compose(root,prompt,submit) {
    const story = document.createElement('h2')
    story.textContent = prompt
    story.style.cssText = 'font:bold 24px Georgia,serif;border-block:4px double;padding:10px 0'
    const guide = document.createElement('p')
    guide.textContent = 'React to the headline! Pick a face or preview a photo. Only send a picture everyone in it is happy to show on TV.'
    const masksGrid = document.createElement('div')
    masksGrid.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:6px'
    const preview = document.createElement('div')
    const status = document.createElement('p')
    status.setAttribute('role','status')
    const print = button('Send to TV')
    print.dataset.print = ''
    print.hidden = true
    let generation = 0
    let selection = ''
    function button(label:string) {
      const el = document.createElement('button')
      el.type = 'button'
      el.textContent = label
      return el
    }
    function choose(entry:string) {
      generation++
      selection = entry
      preview.replaceChildren(...entry ? [portrait(entry)] : [])
      print.hidden = !entry
      status.textContent = entry ? 'Ready to print?' : 'Preparing your photo…'
      for (const el of masksGrid.querySelectorAll('button'))
        el.setAttribute('aria-pressed',String(el.dataset.mask === entry))
    }
    for (const [mask,label] of masks) {
      const pick = button(mask)
      pick.dataset.mask = mask
      pick.setAttribute('aria-label',label)
      pick.setAttribute('aria-pressed','false')
      pick.style.cssText = 'font-size:32px;width:100%;padding:4px'
      pick.onclick = () => choose(mask)
      masksGrid.append(pick)
    }
    root.append(story,guide,masksGrid)
    for (const camera of [true,false]) {
      const file = document.createElement('input')
      file.type = 'file'
      file.accept = 'image/*'
      file.hidden = true
      if (camera) file.setAttribute('capture','user')
      const pick = button(camera ? 'Take selfie' : 'Gallery')
      pick.style.margin = '12px 4px 4px'
      pick.onclick = () => file.click()
      file.onchange = async () => {
        const photo = file.files?.[0]
        if (!photo) return
        file.value = ''
        choose('')
        const request = generation
        try {
          const jpeg = await crop(photo)
          if (request === generation) choose(jpeg)
        } catch {
          if (request === generation) status.textContent = 'Try a smaller JPEG or PNG, or pick a face above.'
        }
      }
      root.append(file,pick)
    }
    print.onclick = () => { if (selection) submit(selection) }
    root.append(status,preview,print)
    return () => { generation++; selection = ''; preview.replaceChildren() }
  },
}
