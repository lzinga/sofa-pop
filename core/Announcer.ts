/** One recorded line. ids are '<game>-<moment>-<number>', or '<game>-prompt-<slug>' for a question read aloud. */
export type Line = { id:string; seconds:number }
export interface Playing { over:Promise<void>; stop():void }
/** Where lines are played. src/sound.ts provides it on the TV. */
export interface Voice {
  /** Fetch one clip. It resolves to nothing when the clip is missing or the browser blocks sound. */
  load(id:string):Promise<(()=>Playing|undefined)|undefined>
  duck(on:boolean):void
}
export interface Cue {
  /** The highest goes first. Lines of equal priority keep their order. */
  priority?:number
  /** Seconds before the line may start. */
  delay?:number
  /** Drop the line if it could not start within this many seconds after that. */
  fresh?:number
  /** Only lines that end within this many seconds from now, so the next screen never cuts one off. */
  within?:number
  /** The line is starting now. */
  start?:()=>void
}
type Job = Required<Pick<Cue,'priority'>> & { from:number; expires:number; end:number; start?:()=>void; pool:Line[] }

/** Seconds before the same line may be heard again, even if nothing else fits. */
export const rest=180

export const slug=(text:string)=>text.toLowerCase().normalize('NFKD').replace(/['\u2018\u2019\u0300-\u036f]/g,'')
  .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')

/**
 * The host's voice on the TV. It says one line at a time and never holds up the game:
 * a line that cannot start in time is dropped, and stop() ends everything at once.
 */
export class Announcer {
  private pools=new Map<string,Line[]>()
  private queue:Job[]=[]
  private current?:{ stop():void }
  private warning?:Playing
  private timer?:ReturnType<typeof setTimeout>
  private hold=0
  private busy=false
  private heard=new Map<string,number>()
  private used=new Set<string>()
  private enabled=true

  constructor(lines:Line[],private voice:Voice,private random=Math.random) {
    for(const line of lines) {
      const key=line.id.includes('-prompt-')?line.id:line.id.replace(/-\d+$/,'')
      this.pools.set(key,[...this.pools.get(key) ?? [],line])
      // Rules are read in order, so a line can be asked for by its number too.
      this.pools.set(line.id,[line])
    }
  }
  /** A line is playing or about to. */
  get talking() { return !!this.current }
  get on() { return this.enabled }
  set on(value:boolean) { this.enabled=value; if(!value) this.stop() }

  /** Say one of the lines for this moment. A game's own lines go before the shared ones. */
  say(game:string,moment:string,cue:Cue={}) {
    this.add(this.pools.get(game+'-'+moment) ?? this.pools.get('shared-'+moment),cue)
  }
  /** Read a question exactly as it is written on the TV. */
  read(game:string,prompt:string,cue:Cue={}) { this.add(this.pools.get(game+'-prompt-'+slug(prompt)),cue) }
  /** A live clock warning shares the speaker but must never wait in the queue. */
  warn(play:()=>Playing|undefined) {
    if(!this.enabled || this.busy || this.current || Date.now()/1000<this.hold) return false
    const warning=play()
    if(!warning) return false
    this.warning=this.current=warning
    this.voice.duck(true)
    void warning.over.then(()=>{
      if(this.current!==warning)return
      this.warning=this.current=undefined
      this.voice.duck(false)
      this.next()
    })
    return true
  }
  cancelWarning() {
    if(!this.warning)return
    this.cut()
    this.next()
  }
  private add(pool:Line[]|undefined,{priority=1,delay=0,fresh=2,within=Infinity,start}:Cue) {
    if(!pool || !this.enabled) return
    const now=Date.now()/1000
    this.queue.push({pool,priority,start,from:now+delay,expires:now+delay+fresh,end:now+within})
    this.next()
  }

  /** Silence, at once, with nothing left in the queue. */
  stop() {
    this.queue=[]
    clearTimeout(this.timer)
    this.cut()
  }
  private cut() {
    const last=this.current
    this.warning=this.current=undefined
    if(!last) return
    last.stop()
    this.voice.duck(false)
  }
  /** Something else has the floor, such as a story made of sounds. */
  floor(taken:boolean) {
    this.busy=taken
    if(taken) this.cut()
    else this.next()
  }
  /** A fanfare is ringing. Lines that are still fresh afterwards wait for it. */
  after(seconds:number) {
    this.hold=Date.now()/1000+seconds
    this.next()
  }

  private pick({pool,end}:Job,now:number) {
    const fits=pool.filter(l=>now+l.seconds<=end && now-(this.heard.get(l.id) ?? -Infinity)>=rest)
    let left=fits.filter(l=>!this.used.has(l.id))
    if(!left.length) {
      for(const l of fits) this.used.delete(l.id)
      left=fits
    }
    return left[Math.floor(this.random()*left.length)]
  }
  private next() {
    clearTimeout(this.timer)
    if(this.current || this.busy) return
    const now=Date.now()/1000
    this.queue=this.queue.filter(j=>j.expires>=now)
    if(!this.queue.length) return
    const due=now<this.hold?[]:this.queue.filter(j=>j.from<=now)
    if(!due.length) {
      const wake=Math.max(this.hold,Math.min(...this.queue.map(j=>j.from)))
      this.timer=setTimeout(()=>this.next(),Math.max(10,Math.ceil((wake-now)*1000)))
      return
    }
    const job=due.reduce((a,b)=>b.priority>a.priority?b:a)
    this.queue.splice(this.queue.indexOf(job),1)
    const line=this.pick(job,now)
    if(line) void this.play(line,job)
    else this.next()
  }
  private async play(line:Line,job:Job) {
    const turn:{stop():void}={stop(){}}
    this.current=turn
    const start=await this.voice.load(line.id).catch(()=>undefined)
    if(this.current!==turn) return
    const now=Date.now()/1000
    // A slow download is a stale line. Better silent than cut off.
    if(start && now<=job.expires && now+line.seconds<=job.end+.15) {
      const playing=start()
      if(!playing){this.current=undefined;this.next();return}
      this.used.add(line.id)
      this.heard.set(line.id,now)
      this.voice.duck(true)
      turn.stop=playing.stop
      job.start?.()
      await playing.over
      if(this.current!==turn) return
      this.voice.duck(false)
    }
    this.current=undefined
    this.next()
  }
}
