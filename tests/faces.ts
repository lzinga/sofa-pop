import type { StepRound } from '../core/StepRound'
import { games } from '../src/catalog'

/** Front Page Faces, for tests of what every match shares: make something, then vote for the best. */
export const face=games.find(g=>g.id==='front-page-faces')!
export const entry={face:'🤩'}
export const send=(r:StepRound,seat:number,value:unknown=entry)=>r.act(seat,'step:'+r.id+':'+r.index,value)
/** A ballot has positions, not seats. This finds the card of a seat. */
export const spot=(r:StepRound,target:number)=>r.order.filter(n=>r.answers(r.rules.play[0]).has(n)).indexOf(target)
export const vote=(r:StepRound,seat:number,target:number)=>send(r,seat,spot(r,target))
/** Seconds of show are over and the phones may act. */
export function advance(r:StepRound) {
  const moved=r.advance()
  r.held=false
  return moved
}
