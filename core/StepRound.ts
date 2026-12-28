import { Round, type RoundView } from './BaseRound'
import type { Seat } from './net/room'
import type { Act, CardTv, Placed, StepGame, StepRules } from './steps/step'
import { shuffle } from './deck'

const sizeLimit=65536

/** Runs the steps a game lists, one after another. Only the TV has one. */
export class StepRound extends Round {
  phase:'step'|'result'='step'
  /** Where the round is in rules.play. */
  index=-1
  /** The step is over and the TV shows how it went. */
  revealing=false
  readonly rules:StepRules
  /** One shuffle of the players per deal, so the place of a card tells nothing. */
  readonly order:number[]
  private readonly names:string[]
  private readonly first:number
  private readonly given=new Map<Placed,Map<number,unknown>>()
  /** The questions of the current step. Each seat ever gets only its own. */
  private prompts=new Map<number,unknown>()
  private drafts=new Map<number,unknown>()
  /** Ran out of time without an answer. */
  private readonly missed=new Set<number>()
  /** Ran out of time, and what they had so far was sent. */
  private readonly kept=new Set<number>()
  get expired(){return this.missed.size+this.kept.size+this.timedOut.size>0}
  /** Seats with a stand-in answer, in each place. */
  private readonly standIns=new Map<Placed,Set<number>>()
  private readonly skipped=new Set<Placed>()

  constructor(readonly game:StepGame,players:Seat[],id:number,turn=id,seated=players) {
    super(players,id,turn,seated)
    this.rules=game.deal({players:players.map(p=>p.number),names:new Map(players.map(p=>[p.number,p.name])),turn})
    this.order=shuffle(players.map(p=>p.number))
    const names=Object.entries(game.steps)
    this.names=this.rules.play.map((placed,i)=>{
      const name=names.find(([,step])=>step===placed.step)?.[0]
      if(!name) throw Error('Step '+(i+1)+' of "'+this.rules.title+'" is not declared in steps.')
      return name
    })
    this.open()
    if(this.phase==='result') throw Error('"'+this.rules.title+'" has no steps for anybody.')
    this.first=this.index
  }

  /** Only while there is a step, not in the result. */
  get current():Placed { return this.rules.play[this.index] }
  /** What the game calls the current step. */
  get stepName() { return this.names[this.index] }
  /** What everybody answered in one place, by seat. Somebody without an answer is not in it. */
  answers<A>(placed:Placed<any,A>):ReadonlyMap<number,A> {
    return (this.given.get(placed) ?? new Map()) as Map<number,A>
  }
  /** Whether the TV made up this answer or a part of it, because the time ran out. */
  standIn(placed:Placed,seat:number) { return !!this.standIns.get(placed)?.has(seat) }
  /** The seat with the most votes, or undefined for a tie or no votes at all. */
  mostVoted(placed:Placed<any,number>) {
    const count=new Map<number,number>()
    for(const seat of this.answers(placed).values()) count.set(seat,(count.get(seat) ?? 0)+1)
    const [first,second]=[...count].sort((a,b)=>b[1]-a[1])
    return first && first[1]!==second?.[1]?first[0]:undefined
  }
  /** Draw somebody's answer on the TV, if there is one. */
  card(root:HTMLElement,placed:Placed,seat:number,tv?:CardTv):Act | undefined {
    const answers=this.answers(placed)
    if(answers.has(seat)) return placed.step.card(root,answers.get(seat),tv) || undefined
  }
  /** Why the TV may go on without asking anybody, while it still shows its part of the step. */
  get pointless() { return this.phase==='step' && this.held && !this.revealing?this.current.pass?.(this):undefined }
  /** Go on without asking. */
  pass() {
    this.skipped.add(this.current)
    this.held=false
    for(const {number:seat} of this.pending) this.missed.add(seat)
    return this.advance()
  }
  /** Whether nobody was asked in this place, because of its pass. */
  passed(placed:Placed) { return this.skipped.has(placed) }

  /** Move to the next step somebody can take part in, or to the result. */
  private open() {
    this.timer=undefined
    this.revealing=false
    this.drafts.clear()
    this.missed.clear()
    this.kept.clear()
    this.timedOut.clear()
    // Whoever is back is counted again.
    for(const p of this.players) if(p.online) this.excused.delete(p.number)
    while(++this.index<this.rules.play.length){
      const {who,prompt,show,cards}=this.current
      const seats=typeof who==='function'?who(this):who
      const people=seats?this.seated.filter(p=>seats.includes(p.number)):this.players
      if(!people.length) continue
      this.prompts=new Map(people.map(p=>[p.number,prompt(p.number,this)]))
      this.given.set(this.current,new Map())
      this.held=!!show || !!cards
      return
    }
    this.phase='result'
    this.prompts.clear()
    // The TV has something to stage before the phones hear about it.
    this.held=!!this.rules.hidden || !!this.rules.suspense
  }

  get voting() { return this.phase==='step' && !!this.current.step.vote }
  get opening() { return this.phase==='step' && this.index===this.first && !this.revealing }
  get fewest() { return this.game.fewest ?? 2 }
  get nudgeAfter() { return this.phase==='step'?Math.round(this.current.step.seconds*.7):Infinity }
  get progress() { return this.phase==='step'?this.given.get(this.current)!:new Map<number,unknown>() }
  get crowd() {
    return this.phase==='result'?[]:this.seated.filter(({number:n})=>
      this.prompts.has(n) && (this.progress.has(n) || !this.excused.has(n)))
  }
  get pending() { return this.crowd.filter(({number:n})=>!this.progress.has(n) && !this.missed.has(n)) }
  protected get limit() { return this.phase==='step'?this.current.step.seconds:undefined }

  private accept(seat:number,answer:unknown):string|undefined {
    const {step,check}=this.current
    const text=JSON.stringify(answer)
    if(text===undefined || text.length>sizeLimit || !step.valid(answer,this.prompts.get(seat))) return 'Please check your answer.'
    const issue=check?.(answer,seat,this)
    if(issue) return issue
    this.progress.set(seat,answer)
  }
  act(seat:number,action:unknown,value:unknown) {
    const place=this.id+':'+this.index, draft=action==='draft:'+place
    if(this.phase!=='step' || !draft && action!=='step:'+place) return 'That step has ended.'
    if(this.held || !this.prompts.has(seat)) return 'Look at the TV!'
    if(this.progress.has(seat)) return 'Already received.'
    if(this.seconds===0 || this.missed.has(seat)) return 'Time is up.'
    if(!draft) return this.accept(seat,value)
    const {step}=this.current, prompt=this.prompts.get(seat)
    if((JSON.stringify(value)?.length ?? Infinity)>sizeLimit || !step.valid(value,prompt) && !step.partial?.(value,prompt))
      return 'Please check your answer.'
    this.drafts.set(seat,value)
  }
  /** Send what somebody had so far. */
  private keep(seat:number) {
    if(!this.drafts.has(seat)) return false
    const draft=this.drafts.get(seat)
    if(this.accept(seat,draft)) return !!this.current.step.partial?.(draft,this.prompts.get(seat)) && this.fill(seat,draft)
    this.kept.add(seat)
    return true
  }
  /** Let the step make up an answer, or the rest of one. */
  private fill(seat:number,draft?:unknown) {
    const {timeout}=this.current.step
    if(!timeout || this.accept(seat,timeout(this.prompts.get(seat),draft))) return false
    this.timedOut.add(seat)
    this.standIns.set(this.current,new Set(this.timedOut))
    return true
  }
  expire() {
    if(this.seconds!==0) return false
    this.timer=undefined
    for(const {number:seat} of this.pending) if(!this.keep(seat) && !this.fill(seat)) this.missed.add(seat)
    return true
  }
  advance() {
    if(this.phase==='result' || !this.revealing && !this.ready) return false
    if(!this.revealing && this.current.reveal){
      this.timer=undefined
      this.revealing=this.held=true
    } else this.open()
    return true
  }
  /** This must not depend on who has the hidden role, or the button would tell. */
  canLose(_people:Seat[],rest:number) {
    const last=this.phase==='step' && this.index===this.rules.play.length-1
    // Nothing is left to play after the last answers, so fewer people can finish it.
    return rest>=(last && !this.opening?Math.min(2,this.fewest):this.fewest)
  }
  excuse(people:Seat[]) {
    const {hidden}=this.rules
    // What the TV already has of an unfinished answer still counts.
    if(this.phase==='step' && !this.held) for(const {number:seat} of people) if(!this.progress.has(seat)) this.keep(seat)
    if(hidden && this.opening) {
      const left=this.players.map(p=>p.number).filter(seat=>this.progress.has(seat) || !this.excused.has(seat) && !people.some(p=>p.number===seat))
      // Before the phones wake up it is always a new deal, so that tells nothing either.
      if(this.held || left.length<this.fewest || !left.includes(hidden.seat)) return false
    }
    for(const {number:seat} of people) this.excused.add(seat)
    return true
  }
  redeal(players:Seat[]) {
    const next=new StepRound(this.game,players,this.id+1,this.turn,this.seated), {coach}=next.rules.play[0]
    // Nobody has seen a question yet, so the TV has nothing to explain.
    next.rules.brief=this.held?this.rules.brief:
      [this.game.redeal ?? '🔄 Fresh start! A new one for everybody who’s here.',...coach?[coach]:[]]
    next.held=true
    return next
  }
  /** The match is over. Drop all answers, because they may be photos. */
  forget() {
    if(this.phase==='result') {
      const points=this.points(), result=this.result()
      this.points=()=>points
      this.result=()=>result
    }
    this.given.clear()
    this.drafts.clear()
  }
  /** Everybody who took part. Somebody the host went on without, and who never answered, keeps their old total. */
  points() {
    const answered=(seat:number)=>[...this.given.values()].some(answers=>answers.has(seat))
    return new Map(this.seated.filter(p=>answered(p.number) || this.players.includes(p) && !this.excused.has(p.number))
      .map(({number:n})=>[n,this.rules.score(n,this)]))
  }
  result() { return this.rules.result(this) }
  view(seat:number):RoundView {
    const base={id:this.id,variant:this.rules.variant,phase:this.phase}
    const seconds=this.seconds, paused=this.timer?.pausedAt!==undefined
    if(this.phase==='result') return this.held?{...base,sent:false,wait:true}:{...base,sent:false,...this.seated.some(p=>p.number===seat)?
      {result:this.result(),score:this.score(seat)}:{wait:true}}
    if(this.held || !this.prompts.has(seat)) return {...base,sent:false,wait:true,...!this.held && {seconds,paused}}
    const sent=this.progress.has(seat), missed=this.missed.has(seat)
    const resume=!sent && !missed && this.current.step.resume && this.drafts.has(seat)
    return {...base,sent:sent || missed,abstained:missed,auto:this.timedOut.has(seat),kept:this.kept.has(seat),seconds,paused,
      step:{name:this.stepName,index:this.index,prompt:sent || missed?undefined:this.prompts.get(seat),
        ...resume && {saved:this.drafts.get(seat)}}}
  }
}
