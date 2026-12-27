import type { Standing } from './Match'
import type { Seat } from './net/room'

/** What one phone hears about a round. */
export interface RoundView {
  id:number
  phase:'step'|'result'
  variant?:string
  sent:boolean
  /** Whole seconds remaining according to the TV. */
  seconds?:number
  paused?:boolean
  auto?:boolean
  abstained?:boolean
  /** The TV has something to show, so there is nothing to do on the phone. */
  wait?:boolean
  result?:string
  /** The controls to mount, where they are in the round and what this seat is asked. */
  step?:{ name:string; index:number; prompt:unknown; saved?:unknown }
  /** The time ran out, and the unfinished answer was sent. */
  kept?:boolean
  /** Total and place stay on the TV until the final scores have been revealed there. */
  score?:{ points:number; total?:number; place?:number; final:boolean }
}

/** What the brief and the waiting lines need to know about any round. */
export interface RoundNotes {
  title:string
  variant?:string
  brief?:string[]
  recap?:string[]
  coach?:string
}

/**
 * One round of a match, whatever its rules: the clock, the people who are missing and the result.
 * StepRound runs the steps a game lists.
 */
export abstract class Round {
  // Filled in by the match when the round ends.
  standings?:Standing[]
  final=false
  /** While the TV talks, phones get no prompt, ballot or result, and nothing they send counts. */
  held=false
  /** The final scores have been revealed on the TV. */
  podium=false
  /** Nobody waits for these seats. They may still take part if they are back in time. */
  readonly excused=new Set<number>()
  /** Seats whose entry was filled in when the time ran out. */
  readonly timedOut=new Set<number>()
  protected timer?:{end:number; duration:number; pausedAt?:number}
  /** A monotonic deadline also handles slow frames and throttled TV tabs. */
  clock=()=>performance.now()

  /**
   * players were dealt in. seated is everybody in the room, whether they play this round or not.
   * A new deal of the same round has a new id but keeps its turn.
   */
  constructor(public players:Seat[],readonly id:number,readonly turn:number,readonly seated:Seat[]) {
    for(const p of seated) if(!players.includes(p)) this.excused.add(p.number)
  }

  abstract readonly phase:RoundView['phase']
  abstract readonly rules:RoundNotes
  /** The host may go on without missing players while this many are left. */
  abstract readonly fewest:number
  /** Seconds before the TV mentions slow players. */
  abstract readonly nudgeAfter:number
  /** People are voting, so the sounds are those of a vote. */
  abstract readonly voting:boolean
  /** Nobody has been asked anything yet, so the brief is still up. */
  abstract readonly opening:boolean
  /** Everybody this step counts: whoever still has to answer, and whoever has. */
  abstract readonly crowd:Seat[]
  abstract readonly pending:Seat[]
  /** The answers of this step by seat. */
  abstract readonly progress:ReadonlyMap<number,unknown>
  /** Seconds for the current input, or undefined for no limit. */
  protected abstract readonly limit:number|undefined
  abstract view(seat:number):RoundView
  abstract act(seat:number,action:unknown,value:unknown):string|undefined
  /** Called by the TV when the clock runs out. */
  abstract expire():boolean
  abstract advance():boolean
  abstract points():Map<number,number>
  abstract result():string
  /** Go on without these people. Returns false if the round has to be dealt again instead. */
  abstract excuse(people:Seat[]):boolean
  /** Whether the round can go on without these people. rest is how many would be left. */
  abstract canLose(people:Seat[],rest:number):boolean
  /** The same round for fewer players, for rounds that cannot simply go on. */
  redeal?(players:Seat[]):Round

  get ready(){ return !this.pending.length }
  get duration(){ return this.timer?.duration ?? 0 }
  get seconds(){
    const t=this.timer
    if(!t || this.ready || this.held) return
    return Math.max(0,Math.ceil((t.end-(t.pausedAt ?? this.clock()))/1000))
  }
  startTimer(){
    if(this.timer || this.held || this.ready) return
    const duration=this.limit
    if(duration) this.timer={end:this.clock()+duration*1000,duration}
  }
  pauseTimer(paused:boolean){
    const t=this.timer
    if(!t || !this.seconds || paused===(t.pausedAt!==undefined)) return false
    if(paused) t.pausedAt=this.clock()
    else {
      t.end+=this.clock()-t.pausedAt!
      t.pausedAt=undefined
    }
    return true
  }
  extend(seconds=15){
    if(!this.timer || !this.seconds || !Number.isSafeInteger(seconds) || seconds<1) return false
    this.timer.end+=seconds*1000
    this.timer.duration+=seconds
    return true
  }
  name(n:number) {return '#'+n+' '+this.seated.find(p=>p.number===n)!.name}
  /** A seat's score on its phone. Totals stay on the TV until the final scores have been revealed there. */
  protected score(seat:number):RoundView['score'] {
    const row=this.standings?.find(s=>s.seat===seat)
    if(!row) return
    const points=this.points().get(seat) ?? 0
    return this.final && !this.podium ? {points,final:false} : {points,total:row.total,place:row.place,final:this.final}
  }
}
