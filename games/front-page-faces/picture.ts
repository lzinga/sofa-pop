import { side } from './warp'

// Base64 characters. A round entry may hold 65536 of them, and the quote needs a few hundred.
export const photoLimit = 60*1024

/** True only for a complete square JPEG of the size the editor makes. The TV checks every entry with it. */
export function validPicture(entry:string) {
  if (entry.length > photoLimit || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(entry)) return false
  // Bound the decoded dimensions too. Canvas encoders write a JPEG frame header before scan data.
  try {
    const bytes = atob(entry.slice(entry.indexOf(',')+1))
    const word = (i:number) => bytes.charCodeAt(i)*256+bytes.charCodeAt(i+1)
    if (word(bytes.length-2) !== 0xffd9) return false
    for (let i=2; i+9<bytes.length && bytes.charCodeAt(i) === 255;) {
      const marker = bytes.charCodeAt(i+1)
      if (marker === 0xc0 || marker === 0xc2) return word(i+5) === side && word(i+7) === side
      if (![0xdb,0xc4,0xdd].includes(marker) && (marker<0xe0 || marker>0xef)) return false
      i += 2 + word(i+2)
    }
  } catch { return false }
  return false
}

export function sheet() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  return canvas
}

/** Flatten to the best JPEG that fits. Nothing but these pixels leaves the phone. */
export function encode(canvas:HTMLCanvasElement) {
  for (const quality of [.92,.86,.8,.72,.62,.5,.38,.26]) {
    const data = canvas.toDataURL('image/jpeg',quality)
    if (validPicture(data)) return data
  }
  // Only something like television snow gets here. Soften it until it fits.
  for (const size of [320,240,120]) {
    const small = document.createElement('canvas'), soft = sheet()
    small.width = small.height = size
    small.getContext('2d')!.drawImage(canvas,0,0,size,size)
    soft.getContext('2d')!.drawImage(small,0,0,side,side)
    const data = soft.toDataURL('image/jpeg',.5)
    if (validPicture(data)) return data
  }
  throw Error('Could not shrink the picture')
}

/** Load a picture. The browser turns phone photos the right way up. */
export async function open(url:string) {
  const image = new Image()
  await new Promise((done,failed) => {
    image.onload = done
    image.onerror = () => failed(Error('Not a picture'))
    image.src = url
  })
  if (!image.naturalWidth) throw Error('Empty picture')
  return image
}

/**
 * Retain a bounded preview of the full photograph so the crop can move outside the middle square.
 * Drawing decodes it. Calling image.decode() first, or createImageBitmap even with resize options, needs more
 * memory: a 50 megapixel photo peaked at about 225 and 250 MB in desktop Chromium instead of 150.
 */
function preview(source:CanvasImageSource,w:number,h:number,mirror=false){
  const scale=Math.min(1,1024/Math.max(w,h))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(w*scale))
  canvas.height=Math.max(1,Math.round(h*scale))
  const c=canvas.getContext('2d')!
  c.fillStyle='#fff5da'
  c.fillRect(0,0,canvas.width,canvas.height)
  if(mirror){c.translate(canvas.width,0);c.scale(-1,1)}
  c.imageSmoothingQuality='high'
  c.drawImage(source,0,0,canvas.width,canvas.height)
  return canvas
}

export async function openPhoto(file:File) {
  if (file.size > 160*1024*1024 || file.type === 'image/svg+xml') throw Error('Unsupported file')
  const url = URL.createObjectURL(file)
  try {
    const image = await open(url)
    const canvas = preview(image,image.naturalWidth,image.naturalHeight)
    image.removeAttribute('src')
    return canvas
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Keep the browser in the foreground and take just one small still. */
export function selfie(root:HTMLElement, done:(photo?:HTMLCanvasElement,error?:boolean)=>void){
  const panel=document.createElement('div'), video=document.createElement('video')
  const snap=document.createElement('button'), cancel=document.createElement('button')
  panel.className='selfie'
  video.muted=true
  video.playsInline=true
  video.setAttribute('aria-label','Selfie preview')
  snap.type=cancel.type='button'
  snap.textContent='Take photo'
  cancel.textContent='Cancel'
  snap.disabled=true
  panel.append(video,snap,cancel)
  root.append(panel)
  let closed=false, live:MediaStream|undefined
  function hidden(){if(document.hidden)finish()}
  function finish(photo?:HTMLCanvasElement,error=false){
    if(closed)return
    closed=true
    document.removeEventListener('visibilitychange',hidden)
    window.removeEventListener('pagehide',cancelCamera)
    live?.getTracks().forEach(track=>track.stop())
    video.srcObject=null
    panel.remove()
    done(photo,error)
  }
  function cancelCamera(){finish()}
  cancel.onclick=cancelCamera
  document.addEventListener('visibilitychange',hidden)
  window.addEventListener('pagehide',cancelCamera)
  video.onloadeddata=()=>{snap.disabled=false}
  snap.onclick=()=>{
    const w=video.videoWidth,h=video.videoHeight,size=Math.min(w,h)
    if(!size)return finish(undefined,true)
    finish(preview(video,w,h,true))
  }
  void navigator.mediaDevices.getUserMedia({
    audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:15}}
  }).then(stream=>{
    if(closed){stream.getTracks().forEach(track=>track.stop());return}
    live=stream
    stream.getVideoTracks()[0].onended=()=>finish(undefined,true)
    video.srcObject=stream
    return video.play()
  }).catch(()=>finish(undefined,true))
  return cancelCamera
}
