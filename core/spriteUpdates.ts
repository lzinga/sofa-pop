import {castSheet} from './game'

// Both the sheet and frame layout contribute to this build's cache key.
declare const __CAST_VERSIONS__: Record<string,string>
declare const __LIVE_SPRITES__: boolean
const versions = typeof __CAST_VERSIONS__==='undefined' ? {} : {...__CAST_VERSIONS__}

export function spriteUrl(id:string, ext='png') {
  return castSheet(id)+'.'+ext+(versions[id]?'?v='+versions[id]:'')
}

type Listener=(id:string,image:HTMLImageElement)=>void
let onChange: Listener | undefined
export function onSpriteUpdate(listener:Listener){ onChange=listener }

// Only local previews connect. An update replaces pixels, never the room or its inputs.
if(typeof __LIVE_SPRITES__!=='undefined' && __LIVE_SPRITES__ && typeof EventSource!=='undefined' && !new URLSearchParams(location.search).has('practice')){
  let stream:EventSource
  const connect=()=>{
    stream=new EventSource('sprite-updates')
    stream.onmessage=async event=>{
      const {id,version}=JSON.parse(event.data)
      if(!Object.hasOwn(versions,id) || versions[id]===version)return
      const previous=versions[id]
      versions[id]=version
      const image=new Image()
      image.src=spriteUrl(id)
      try { await image.decode() }
      catch {
        if(versions[id]===version) versions[id]=previous
        return
      }
      if(versions[id]!==version)return
      document.querySelectorAll<HTMLElement>('.portrait[data-cast="'+id+'"]').forEach(el=>{
        el.style.backgroundImage='url("'+image.src+'")'
      })
      onChange?.(id,image)
    }
  }
  connect()
  window.addEventListener('pagehide',()=>stream.close())
  window.addEventListener('pageshow',e=>{if(e.persisted) connect()})
}
