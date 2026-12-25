import { sha256 } from '@noble/hashes/sha2.js'
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js'

// Signaling only needs the route. Never use it as the credential for a seat.
export type Invite = {route:string; proof:string}
export function invite(code:string):Invite {
  const derive=(purpose:string)=>bytesToHex(sha256(utf8ToBytes('sofa-pop/v2/'+purpose+'/'+code)))
  return {route:derive('route'),proof:derive('join')}
}
