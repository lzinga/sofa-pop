import { network } from '../core/game'
import type { Config } from '../core/net'

// Replaced by a boolean at build time. Standalone test bundles default to public mode.
declare global { interface Window { readonly __LOCAL_TOOLS__?: boolean } }
export const desktop = location.hostname==='localhost' && location.protocol==='http:'
export const practice = window.__LOCAL_TOOLS__ && desktop && window.parent!==window && new URLSearchParams(location.search).has('practice')

export function connection():Config {
  const config=network('sofapop-phaser')
  if(window.__LOCAL_TOOLS__ && practice){
    const params = new URLSearchParams(location.search)
    config.namespace+='-practice'
    config.controllerId=params.get('practice') || undefined
    if(config.controllerId)config.connectLocal=(code,port)=>{
      const tv=window.parent.document.querySelector<HTMLIFrameElement>('#tv')!
      tv.contentWindow!.postMessage({practice:code},location.origin,[port])
    }
    config.onRoom=code=>window.parent.postMessage({type:'party-room',code},location.origin)
  }
  return config
}
