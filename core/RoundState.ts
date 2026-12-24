import type { RoundDefinition } from './round'
import type { Standing } from './Match'
import type { Seat } from './net/room'

export type RoundView = {
  id:number
  phase:'write'|'vote'|'result'
  prompt:string
  variant?:string
  sent:boolean
  result?:string
  score?:{ points:number; total:number; place:number; final:boolean }
}
export class RoundState {
  phase:RoundView['phase']='write'
  entries=new Map<number,string>()
  votes=new Map<number,number>()
  // Filled in by the match when the round ends.
  standings?:Standing[]
  final=false
  readonly rules:ReturnType<RoundDefinition['create']>
  constructor(readonly game:RoundDefinition, readonly players:Seat[],readonly id:number) {
    this.rules=game.create(players.map(p=>p.number),id)
  }
  get progress(){ return this.phase==='write'?this.entries:this.votes }
  view(seat:number):RoundView {
    return {id:this.id, variant:this.rules.variant, phase:this.phase, sent:this.progress.has(seat),
      prompt:this.phase==='write'?this.rules.prompt(seat):this.rules.question,
      result:this.phase==='result'?this.result():undefined,score:this.score(seat)}
  }
  act(seat:number, action:unknown, value:unknown) {
    if (!this.players.some(p=>p.number===seat) || action!==this.phase+':'+this.id)
      return 'That step has ended.'
    if (this.progress.has(seat)) return 'Already received.'
    if (this.phase==='write' && typeof value==='string' && value.length<=65536 &&
      this.game.valid(value,this.rules.prompt(seat),this.rules.variant)) this.entries.set(seat,value)
    else if (this.phase==='vote' && typeof value==='number' && value!==seat && this.entries.has(value))
      this.votes.set(seat,value)
    else return 'Please check your choice.'
  }
  advance() {
    if (this.progress.size!==this.players.length || this.phase==='result') return false
    this.phase=this.phase==='write'?'vote':'result'
    return true
  }
  private score(seat:number) {
    const row=this.standings?.find(s=>s.seat===seat)
    return row && {points:this.points().get(seat)!,total:row.total,place:row.place,final:this.final}
  }
  /** Hidden-role games reward sharp eyes and a clean getaway. Others pay a point per vote plus one for the top card. */
  points() {
    const odd=this.rules.odd
    const high=Math.max(...this.players.map(p=>this.count(p.number)))
    return new Map(this.players.map(({number:n}):[number,number]=>[n,odd
      ? n===odd ? (this.caught?0:3) : (this.votes.get(n)===odd?2:0)
      : this.count(n)+Number(high>0 && this.count(n)===high)]))
  }
  count(seat:number) {return [...this.votes.values()].filter(v=>v===seat).length}
  name(n:number) {return '#'+n+' '+this.players.find(p=>p.number===n)!.name}
  get caught() {
    const odd=this.rules.odd
    if(!odd || this.phase!=='result')return undefined
    return this.players.every(p=>p.number===odd || this.count(p.number)<this.count(odd))
  }
  result() {
    const high=Math.max(...this.players.map(p=>this.count(p.number)))
    const winners=this.players.filter(p=>this.count(p.number)===high)
    if(this.rules.odd) {
      const found=this.caught===true
      if(this.rules.outcome) return this.rules.outcome(this.name(this.rules.odd),found)
      return this.name(this.rules.odd)+(found?' was caught!':' fooled the room!')+' '+this.rules.reveal
    }
    return winners.length===1 ? this.name(winners[0].number)+' wins!':'It’s a tie! Look for the gold cards.'
  }
}
