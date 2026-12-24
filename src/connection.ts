import { network } from '../core/game'
import type { Config } from '../core/net'

export const desktop = location.hostname==='localhost' && location.protocol==='http:'
const params = new URLSearchParams(location.search)
export const practice = desktop && window.parent!==window && params.has('practice')

export function connection():Config {
  const config=network('sofapop-phaser')
  if(practice){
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
