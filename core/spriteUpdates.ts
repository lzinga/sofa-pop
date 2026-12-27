import {castSheet} from './game'

// The sheet's content is its cache key.
declare const __CAST_VERSIONS__: Record<string,string>
declare const __LIVE_SPRITES__: boolean
const versions = typeof __CAST_VERSIONS__==='undefined' ? {} : {...__CAST_VERSIONS__}

export function spriteUrl(id:string) {
  return castSheet(id)+'.webp'+(versions[id]?'?v='+versions[id]:'')
}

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
    }
  }
  connect()
  window.addEventListener('pagehide',()=>stream.close())
  window.addEventListener('pageshow',e=>{if(e.persisted) connect()})
}
