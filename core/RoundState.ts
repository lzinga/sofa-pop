import type { Ballot, RoundDefinition } from './round'
import type { Standing } from './Match'
import type { Seat } from './net/room'

export type RoundView = {
  id:number
  phase:'write'|'vote'|'result'
  prompt:string
  role?:string
  variant?:string
  sent:boolean
  /** Whole seconds remaining according to the TV. */
  seconds?:number
  paused?:boolean
  auto?:boolean
  abstained?:boolean
  /** The TV has something to show, so there is nothing to do on the phone. */
  wait?:boolean
  /** The seats on the ballot. Players without an entry are not on it. */
  choices?:number[]
  ballotIndex?:number
  options?:string[]
  ownIndex?:number
  saved?:string
  result?:string
  /** Total and place stay on the TV until the final scores have been revealed there. */
  score?:{ points:number; total?:number; place?:number; final:boolean }
}
export class RoundState {
  phase:RoundView['phase']='write'
  entries=new Map<number,string>()
  votes=new Map<number,number>()
  ballots:Ballot[]=[]
  ballotIndex=0
  get ballot(){return this.phase==='vote'?this.ballots[this.ballotIndex]:undefined}
  get hasVotes(){return this.votes.size>0 || this.ballots.some(b=>b.votes.size)}
  private excluded(seat:number){return this.ballot?.excludeAuthors && this.ballot.options.some(o=>o.seat===seat)}
  // Filled in by the match when the round ends.
  standings?:Standing[]
  final=false
  /** While the TV talks, phones get no prompt, ballot or result, and nothing they send counts. */
  held=false
  /** The final scores have been revealed on the TV. */
  podium=false
  readonly rules:ReturnType<RoundDefinition['create']>
  /** Nobody waits for these seats in this round. They may still vote if they are back in time. */
  readonly excused=new Set<number>()
  readonly timedOut=new Set<number>()
  readonly abstained=new Set<number>()
  private drafts=new Map<number,string>()
  /** One shuffle per deal, shared by TV and ballots. Seat identity never changes. */
  readonly order:number[]
  private timer?:{end:number; duration:number; pausedAt?:number}
  /** A monotonic deadline also handles slow frames and throttled TV tabs. */
  clock=()=>performance.now()
  get duration(){ return this.timer?.duration ?? 0 }
  get seconds(){
    const t=this.timer
    if(!t || this.ready || this.held) return
    return Math.max(0,Math.ceil((t.end-(t.pausedAt ?? this.clock()))/1000))
  }
  startTimer(){
    if(this.timer || this.held || this.ready || this.phase==='result') return
    if(this.phase==='write' && !this.game.timeout) return
    const duration=this.phase==='write'?(this.rules.seconds ?? 30):(this.ballot?.seconds ?? 25)
    this.timer={end:this.clock()+duration*1000,duration}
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
  /** Called by the TV. A missed vote must never become a vote for a random opponent. */
  expire(){
    if(this.seconds!==0) return false
    this.timer=undefined
    if(this.phase==='write'){
      for(const {number:seat} of this.pending){
        const prompt=this.rules.prompt(seat)
        const draft=this.drafts.get(seat)
        const answer=draft && this.game.valid(draft,prompt,this.rules.variant) ?
          draft : this.game.timeout?.(prompt,this.rules.variant,draft)
        // Keep manual submission open if a game supplies a broken fallback.
        if(typeof answer!=='string' || answer.length>65536 || !this.game.valid(answer,prompt,this.rules.variant)) continue
        this.entries.set(seat,answer)
        this.timedOut.add(seat)
      }
      this.drafts.clear()
    }else{
      for(const {number:seat} of this.pending){
        this.abstained.add(seat)
        if(!this.ballot)this.excused.add(seat)
      }
    }
    return true
  }
  /**
   * players were dealt in and get a card. seated is everybody in the room, whether they play this round or not.
   * A new deal of the same round has a new id but keeps its turn.
   */
  constructor(readonly game:RoundDefinition, public players:Seat[],readonly id:number,readonly turn=id,readonly seated=players) {
    this.rules=game.create(players.map(p=>p.number),turn,new Map(players.map(p=>[p.number,p.name])))
    this.order=players.map(p=>p.number)
    for(let i=this.order.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1))
      const swap=this.order[i]
      this.order[i]=this.order[j]
      this.order[j]=swap
    }
    for(const p of seated) if(!players.includes(p)) this.excused.add(p.number)
  }
  get progress(){ return this.phase==='write'?this.entries:this.votes }
  /** Everybody this step counts: whoever still has to answer, and whoever has. */
  get crowd(){
    return this.phase==='write'?this.players:this.seated.filter(p=>!this.excluded(p.number) && (this.votes.has(p.number) || !this.excused.has(p.number)))
  }
  get pending(){ return this.phase==='result'?[]:this.crowd.filter(p=>!this.progress.has(p.number) && !this.abstained.has(p.number)) }
  get ready(){ return !this.pending.length }
  /** Who would still have a card. A sent answer stays in the round, even if its phone is gone. */
  without(people:Seat[]){ return this.players.filter(p=>!people.includes(p) || this.entries.has(p.number)) }
  /** Go on without these people. Returns false if the round has to be dealt again instead. */
  excuse(people:Seat[],fewest:number) {
    if(this.phase==='write') {
      const rest=this.without(people), odd=this.rules.odd
      if(this.rules.ballots && rest.length!==this.players.length)return false
      if(rest.length<fewest || odd && (this.held || !rest.some(p=>p.number===odd))) return false
      this.players=rest
    }
    for(const p of people) this.excused.add(p.number)
    return true
  }
  /** Two cards and nobody else to judge them. Each could only vote for the other, so there is no vote. */
  get duel(){
    return !this.rules.odd && this.players.length===2 && !this.seated.some(p=>p.online && !this.players.includes(p))
  }
  /** Both cards win. */
  draw() {
    const [a,b]=this.players
    this.held=false
    this.votes.set(a.number,b.number).set(b.number,a.number)
  }
  view(seat:number):RoundView {
    // Somebody who joined during the final scores was not in this round.
    const crew=this.phase==='write'?this.players:this.seated
    if(this.held || this.excluded(seat) || !crew.some(p=>p.number===seat)){
      const waiting:RoundView={id:this.id,variant:this.rules.variant,phase:this.phase,sent:false,prompt:'',wait:true}
      if(!this.held && this.excluded(seat)){
        waiting.seconds=this.seconds
        waiting.paused=this.timer?.pausedAt!==undefined
      }
      return waiting
    }
    return {id:this.id, variant:this.rules.variant, phase:this.phase, sent:this.progress.has(seat) || this.abstained.has(seat),
      seconds:this.seconds, paused:this.timer?.pausedAt!==undefined,
      auto:this.phase==='write' && this.timedOut.has(seat),
      abstained:this.phase==='vote' && this.abstained.has(seat),
      role:this.phase==='write' && !this.entries.has(seat)?this.rules.role?.(seat):undefined,
      prompt:this.phase==='write'?this.rules.prompt(seat):this.ballot?.question ?? this.rules.ballot ?? this.rules.question,
      saved:this.game.restoreDraft && this.phase==='write' && !this.entries.has(seat)?this.drafts.get(seat):undefined,
      ballotIndex:this.ballot?this.ballotIndex:undefined,
      options:this.ballot?.options.map(o=>o.text),
      ownIndex:this.ballot?.options.findIndex(o=>o.seat===seat),
      choices:!this.ballot && this.phase==='vote'?this.order.filter(n=>this.players.some(p=>p.number===n)):undefined,
      result:this.phase==='result'?this.result():undefined,score:this.score(seat)}
  }
  act(seat:number, action:unknown, value:unknown) {
    const crew=this.phase==='write'?this.players:this.seated
    const draft=this.phase==='write' && action==='draft:'+this.id
    if (!crew.some(p=>p.number===seat) || !draft && action!==this.phase+':'+this.id+(this.ballot?':'+this.ballotIndex:''))
      return 'That step has ended.'
    if (this.held || this.excluded(seat)) return 'Look at the TV!'
    if (this.seconds===0 || this.abstained.size) return 'Time is up.'
    if (this.progress.has(seat)) return 'Already received.'
    if (draft) {
      // Even an incomplete sequence supersedes the previous draft.
      if(typeof value!=='string' || value.length>65536 || !this.game.validDraft?.(value)) return 'Please check your choice.'
      this.drafts.set(seat,value)
      return
    }
    if(this.ballot){
      const choice=typeof value==='number' && Number.isInteger(value)?this.ballot.options[value-1]:undefined
      if(!choice || choice.seat===seat)return 'Please check your choice.'
      this.votes.set(seat,choice.seat)
      return
    }
    if (this.phase==='write' && typeof value==='string' && value.length<=65536 &&
      this.game.valid(value,this.rules.prompt(seat),this.rules.variant)) this.entries.set(seat,value)
    else if (this.phase==='vote' && typeof value==='number' && value!==seat && this.entries.has(value))
      this.votes.set(seat,value)
    else return 'Please check your choice.'
  }
  advance() {
    if (!this.ready || this.phase==='result') return false
    this.timer=undefined
    this.drafts.clear()
    if(this.phase==='write'){
      this.ballots=this.rules.ballots?.(this) ?? []
      this.phase='vote'
    }else if(this.ballotIndex+1<this.ballots.length){
      this.ballotIndex++
      this.abstained.clear()
    }else this.phase='result'
    if(this.ballot)this.votes=this.ballot.votes
    return true
  }
  private score(seat:number) {
    const row=this.standings?.find(s=>s.seat===seat)
    if(!row) return
    const points=this.points().get(seat) ?? 0
    return this.final && !this.podium ? {points,final:false} : {points,total:row.total,place:row.place,final:this.final}
  }
  points() {
    const high=Math.max(...this.players.map(p=>this.count(p.number)))
    // Returning players can vote even if they have no entry.
    const scoring=this.seated.filter(p=>this.players.includes(p) || this.votes.has(p.number))
    const points=new Map<number,number>()
    for(const {number} of scoring){
      const votes=this.count(number)
      const score=this.hasVotes ? this.rules.score?.(number,this) ?? votes+Number(votes===high) : 0
      points.set(number,score)
    }
    return points
  }
  count(seat:number):number {return (this.ballots.length?this.ballots:[{votes:this.votes}]).reduce((sum,b)=>sum+[...b.votes.values()].filter(v=>v===seat).length,0)}
  name(n:number) {return '#'+n+' '+this.seated.find(p=>p.number===n)!.name}
  get caught() {
    const odd=this.rules.odd
    if(!odd || this.phase!=='result' || !this.votes.size)return undefined
    return this.players.every(p=>p.number===odd || this.count(p.number)<this.count(odd))
  }
  /** The kind of ending the result line describes, for the announcer. */
  get ending():'caught'|'escaped'|'nobody-spotted'|'clean-sweep'|'tie'|'winner'|undefined {
    if(this.ballots.length || this.phase!=='result' || !this.votes.size) return
    const odd=this.rules.odd, counts=this.players.map(p=>this.count(p.number)), high=Math.max(...counts)
    const seat=odd ?? this.players[counts.indexOf(high)].number
    const votes=this.count(seat), others=this.votes.size-Number(this.votes.has(seat))
    const tied=counts.filter(n=>n===high).length>1, sweep=others>=4 && votes===others
    if(odd) return this.caught?sweep?'clean-sweep':'caught':!votes?'nobody-spotted':votes===high?'tie':'escaped'
    // Two cards that share a win have no line. The TV explains it.
    return tied?this.players.length===2?undefined:'tie':sweep?'clean-sweep':'winner'
  }
  result() {
    if(!this.hasVotes) return 'No votes this round. No points awarded.'
    if(this.ballots.length){
      const scores=[...this.points()].sort((a,b)=>b[1]-a[1])
      return scores[0][1]===scores[1][1]?'Tied for first this round!':this.name(scores[0][0])+' wins this round!'
    }
    /** Everybody who could have voted for this card, and its owner. */
    const table=(seat:number)=>this.votes.size+Number(!this.votes.has(seat))
    if(this.rules.odd) {
      const found=this.caught===true
      if(this.rules.outcome) return this.rules.outcome(this.name(this.rules.odd),found,this.count(this.rules.odd),table(this.rules.odd))
      return this.name(this.rules.odd)+(found?' was caught!':' fooled the room!')+' '+this.rules.reveal
    }
    const [first,second]=this.players.map(p=>({seat:p.number,votes:this.count(p.number)})).sort((a,b)=>b.votes-a.votes)
    if(first.votes===second.votes && this.players.length===2) return 'Only two in this one, so you both win!'
    if(first.votes===second.votes) return 'It’s a tie! Look for the gold cards.'
    // At a small table a clean sweep or a single vote between two cards is nothing special.
    const seated=table(first.seat)
    const cheer=seated<5?'':first.votes===seated-1?' Every single vote!':first.votes-second.votes===1?' By a whisker!':''
    return this.name(first.seat)+' wins!'+cheer
  }
}
