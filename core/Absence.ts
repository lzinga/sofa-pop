import type { Seat } from './net/room'
import type { RoundDefinition } from './round'
import { RoundState } from './RoundState'

/** How long the TV waits before the host may go on without somebody. */
export const patience={
  offline:30000,  // ms without a connection
  silent:60,      // s after the nudge while a connected phone sends nothing
  vote:30         // s before the TV mentions late voters
}
const least=(game:RoundDefinition)=>game.fewest ?? 2

/**
 * Who is missing, and whether the host may go on without them.
 * Nobody is ever skipped automatically. Whoever comes back is dealt into the next question.
 */
export class Absence {
  /** The host went on without these seats and they are still offline. */
  private gone=new Set<number>()
  private quiet=new Map<number,number>()
  constructor(private clock=()=>Date.now()) {}

  /** Call on every change of the room. Coming back ends an absence, and starts a fresh wait for an answer. */
  look(seats:Seat[]) {
    for(const p of seats) if(p.online) this.gone.delete(p.number); else this.quiet.delete(p.number)
  }
  /** A match starts with whoever is here. The others are dealt in once they are back. */
  begin(seats:Seat[]) {
    this.gone=new Set(seats.filter(p=>!p.online).map(p=>p.number))
  }
  /** One second of writing or voting. */
  tick(r:RoundState) {
    for(const p of r.pending) if(p.online) this.quiet.set(p.number,(this.quiet.get(p.number) ?? 0)+1)
  }
  /** Phones start a new input, so nobody has kept the others waiting yet. */
  fresh() { this.quiet.clear() }
  nudgeAfter(r:RoundState) { return r.phase==='vote' ? patience.vote : r.rules.nudgeAfter ?? 90 }

  /** Offline players the TV is waiting for. */
  missing(r:RoundState) {
    return r.seated.filter(p=>!p.online && !this.gone.has(p.number) && (r.phase==='result' || !r.excused.has(p.number)))
  }
  /** Everybody the next question would go to. */
  present(seats:Seat[]) { return seats.filter(p=>!this.gone.has(p.number)) }
  /** The next round needs everyone back, or the host's word, and enough players. */
  canDeal(r:RoundState) { return !this.missing(r).length && this.present(r.seated).length>=least(r.game) }

  /** The people the host may leave out now. enough is false when the game cannot go on without them. */
  offer(r:RoundState) {
    const missing=this.missing(r), pending=r.held?[]:r.pending
    const due=(p:Seat)=>p.online ? (this.quiet.get(p.number) ?? 0)>=this.nudgeAfter(r)+patience.silent :
      this.clock()-(p.lost ?? this.clock())>=patience.offline
    const late=pending.length?pending:missing
    if(!late.length || !late.every(due)) return
    const people=r.seated.filter(p=>late.includes(p) || missing.includes(p) && due(p))
    return {people,enough:this.enough(r,people),key:[r.id,r.phase,...people.map(p=>p.number)].join()}
  }
  private enough(r:RoundState,people:Seat[]) {
    const rest=this.present(r.seated).filter(p=>!people.includes(p)).length
    if(r.phase==='result') return r.final && !r.podium || rest>=least(r.game)
    if(r.phase==='vote') return rest>=2 && (r.held || r.votes.size>0)
    // A hidden role may have to be dealt again. This must not depend on who holds it, or the button would tell.
    return rest>=least(r.game) || !r.rules.odd && r.without(people).length>=least(r.game)
  }
  /**
   * Go on without the people in this offer. Returns the round to play: the same one, or a new deal.
   * Returns nothing if the offer is out of date, for example because somebody just came back.
   */
  skip(r:RoundState,key:string):RoundState|undefined {
    const offer=this.offer(r)
    if(!offer?.enough || offer.key!==key) return
    const {people}=offer
    for(const p of people) if(!p.online) this.gone.add(p.number)
    if(r.phase==='result' || r.excuse(people,least(r.game))) return r
    const next=new RoundState(r.game,this.present(r.seated).filter(p=>!people.includes(p)),r.id+1,r.turn,r.seated)
    // Before the phones wake up nobody has seen a question, so the TV has nothing to explain.
    next.rules.brief=r.held ? r.rules.brief :
      [r.game.redeal ?? '🔄 Fresh start! A new one for everybody who’s here.',...next.rules.coach?[next.rules.coach]:[]]
    next.held=true
    return next
  }
}
