import type { Cue } from './feedback'
import * as Tone from 'tone'
import { gamePath, type Character, type LobbyGame } from './game'

type Instrument = { id: string; path: string; notes: string[]; volume: number; release: number }
export interface MusicState {
  phase:'lobby'|'write'|'vote'|'result'
  progress:number
  variant?:string
  caught?:boolean
}
export type MusicEvent = MusicState['phase']|'ready'|'join'
export interface Beat extends MusicState {
  step: number
  beat: number
  cycle: { air: number; turn: number }
  note(id: string, n: number, time: number, length: number, velocity?: number): void
  drum(time: number, level: number): void
  brush(time: number, level: number): void
  fx(type: 'paper'|'key', time: number, length: number, level: number): void
  pick(values: number[]): number
}
export interface Track {
  name: string
  group: string
  bpm: number
  instruments: Instrument[]
  event?(band:Beat,time:number,event:MusicEvent):void
  intro(band: Beat, time: number): void
  play(band: Beat, time: number): void
}

export type Voice = { pitch: number; kind: 'signature'|'silent'|'clip'|'squeak'|'boing'|'bell'|'fart'; clip?: string }
export function soundKey(game: LobbyGame, actor: Character) {
  return 'sofa.voice.'+game.id+'.'+actor.id
}
export function voiceFor(game: LobbyGame, actor: Character): Voice {
  try {
    const saved = localStorage.getItem(soundKey(game,actor))
    if (saved) {
      const voice: Voice = JSON.parse(saved)
      if (['signature','silent','clip','squeak','boing','bell','fart'].includes(voice.kind)
        && Number.isFinite(voice.pitch) && Math.abs(voice.pitch) <= 12
        && (voice.kind !== 'clip' || typeof voice.clip === 'string' && voice.clip.startsWith('data:audio/'))) {
        return voice
      }
    }
  } catch {}
  return { pitch:0, kind:'signature' }
}

export function joinLevel() {
  try {
    const level = Number(localStorage.getItem('sofa.join.level') ?? .75)
    if (Number.isFinite(level)) return Math.max(0, Math.min(1, level))
  } catch {}
  return .75
}

/** One transport per page. Tracks own their arrangements and sample lists. */
export class Mixer {
  private output = new Tone.Gain(.7).connect(new Tone.Limiter(-3).toDestination())
  // User levels stay separate from temporary fades during a line or track change.
  private bandLevel = new Tone.Gain(1).connect(this.output)
  private fx = new Tone.Gain(1).connect(this.output)
  private speechLevel = new Tone.Gain(1).connect(this.output)
  private music = new Tone.Gain(1).connect(this.bandLevel)
  private delay = new Tone.FeedbackDelay(.31,.21).connect(this.music)
  private voices = new Map<string,Tone.Sampler|Tone.PolySynth>()
  private kick = new Tone.MembraneSynth({
    pitchDecay:.025, octaves:2, envelope:{attack:.002,decay:.19,sustain:0,release:.05},volume:-12
  }).connect(this.music)
  private brushKit = new Tone.NoiseSynth({
    noise:{type:'pink'},envelope:{attack:.004,decay:.14,sustain:0,release:.02},volume:-19
  }).connect(this.music)
  private current?: Track
  private requested?:Track
  private state:MusicState={phase:'lobby',progress:0}
  private lastJoin=-Infinity

  respond(track:Track,state:MusicState,join=false) {
    if(this.requested!==track)return
    const previous=this.state
    this.state=state
    if(this.current!==track || !track.event || !this.audible)return
    const t=Tone.now()+.025
    if(join){
      if(t-this.lastJoin<.4)return
      this.lastJoin=t
      track.event(this.band(track),t,'join')
    }else if(state.phase!==previous.phase){
      // Change harmony at the next beat without restarting the transport.
      this.step-=this.step%4
      track.event(this.band(track),t,state.phase)
    }else if(previous.progress<1 && state.progress===1 && state.phase==='write'){
      track.event(this.band(track),t,'ready')
    }
  }
  private serial = 0
  private next = 0
  private step = 0
  private cycle = { air:0, turn:0 }
  private joinTime = 0
  private joinEpoch = 0
  private entrances = new Set<AudioBufferSourceNode | Tone.Synth>()
  private audible = true
  private clips = new Map<string,Promise<AudioBuffer>>()

  constructor() {
    this.delay.wet.value = .13
    const voice = (id: string, type: 'triangle'|'sine'|'triangle3', attack: number, decay: number,
      sustain: number, release: number, db: number, pan: number, wet = true) => {
      const p = new Tone.Panner(pan).connect(wet ? this.delay : this.music)
      const v = new Tone.PolySynth(Tone.Synth,{oscillator:{type},envelope:{attack,decay,sustain,release}}).connect(p)
      v.volume.value = db
      this.voices.set(id,v)
    }
    voice('bass','triangle',.008,.23,.24,.09,-12,0,false)
    voice('vibes','sine',.004,.44,.08,.5,-17,.24)
    voice('ep','triangle3',.013,.56,.19,.38,-19,.22)
    voice('tick','sine',.001,.028,0,.01,-19,.1,false)
    Tone.getContext().setInterval(() => this.schedule(),.025)
  }

  mix(muted: boolean, level: number, {music=1,effects=1,voice=1} = {}) {
    this.audible = !muted && level > 0
    if (!this.audible) this.cancelJoins()
    this.output.gain.rampTo(this.audible ? Math.min(1,level) : 0,.04)
    this.bandLevel.gain.rampTo(music,.08)
    this.fx.gain.rampTo(effects,.08)
    this.speechLevel.gain.rampTo(voice,.08)
  }

  private quiet = false
  private speech = false
  duck(quiet: boolean) { this.quiet = quiet; this.dip() }
  /** The announcer only needs the band a little lower. */
  underline(speech: boolean) { this.speech = speech; this.dip() }
  private get bandGain() { return this.quiet ? .1 : this.speech ? .35 : 1 }
  private dip() {
    const level = this.bandGain
    this.music.gain.rampTo(level,level < 1 ? this.speech && !this.quiet ? .18 : .08 : .5)
  }

  /** End a lobby or studio preview, including queued and still-decoding clips. */
  cancelJoins() {
    this.joinEpoch++
    this.joinTime = 0
    for (const voice of this.entrances) {
      if (voice instanceof Tone.Synth) voice.dispose()
      else voice.stop()
    }
    this.entrances.clear()
  }

  private hits = { drum:-Infinity, brush:-Infinity }
  /** Each drum can only be hit later than the last time, also when another track has already planned a beat. */
  private after(drum: keyof typeof this.hits, time: number) {
    return this.hits[drum] = Math.max(time,this.hits[drum]+.005)
  }

  private band(track: Track): Beat {
    return {
      ...this.state,step: this.step, beat: 60/track.bpm, cycle: this.cycle,
      pick: items => items[Math.floor(Math.random()*items.length)],
      note: (id,n,t,d,v=1) => {
        const voice = this.voices.get(track.group+'/'+id) ?? this.voices.get(id)
        if (!voice || (voice instanceof Tone.Sampler && !voice.loaded)) return
        voice.triggerAttackRelease(Tone.Frequency(n,'midi').toFrequency(),d,t,v)
        if (id === 'vibes' || id === 'ep')
          this.voices.get('tick')!.triggerAttackRelease(Tone.Frequency(n+24,'midi').toFrequency(),.035,t,v*.21)
      },
      drum: (t,v) => this.kick.triggerAttackRelease('C2',.1,this.after('drum',t),v),
      brush: (t,v) => this.brushKit.triggerAttackRelease(.09,this.after('brush',t),v),
      fx: (type,t,d,v) => {
        const ctx = Tone.getContext().rawContext
        const buffer = ctx.createBuffer(1,Math.ceil(ctx.sampleRate*d),ctx.sampleRate)
        const data = buffer.getChannelData(0)
        let low = 0
        for (let i=0;i<data.length;i++) {
          const x=i/ctx.sampleRate, u=x/d, r=Math.random()*2-1
          low += .19*(r-low)
          const y = type === 'paper'
            ? (r-low)*Math.sin(3.14*u)**2*(.42+.23*Math.sin(144*x)+.15*Math.sin(61*x))
            : (r*.65+Math.sin(5600*x)*.32+Math.sin(1650*x)*.55)*Math.exp(-10*u)
          data[i]=v*y*Math.min(1,i/30,(data.length-i)/100)
        }
        const source=ctx.createBufferSource()
        source.buffer=buffer
        Tone.connect(source,this.music)
        source.start(t)
      }
    }
  }

  private schedule() {
    if (!this.current) return
    const now = Tone.now()
    if (this.next < now-.2) this.next = now
    while (this.next < now+.09) {
      const band = this.band(this.current)
      this.current.play(band,this.next)
      this.next += band.beat
      this.step++
    }
  }

  async play(track: Track) {
    if (!Number.isFinite(track.bpm) || track.bpm <= 0) throw new Error('Invalid track tempo')
    if(this.requested!==track){
      this.state={phase:'lobby',progress:0}
      this.requested=track
    }
    const request = ++this.serial
    await Tone.start()
    if (request !== this.serial) return
    for (const instrument of track.instruments) {
      const {id,path,notes,volume,release} = instrument
      const key = track.group+'/'+id
      if (this.voices.has(key)) continue
      const urls = Object.fromEntries(notes.map(note => [note,path+'/'+note+'.mp3']))
      this.voices.set(key,new Tone.Sampler({urls,volume,release}).connect(this.delay))
    }
    await Tone.loaded()
    if (request !== this.serial || this.current === track) return
    const transition = this.current && this.current.group !== track.group
    if (transition) {
      // Soften the tails of the previous band as the new intro starts.
      const at=Tone.now()
      this.music.gain.rampTo(.06,.05,at)
      this.music.gain.rampTo(this.bandGain,.22,at+.055)
    }
    this.current = track
    this.cycle = { air:0, turn:0 }
    this.step = 0
    this.next = Tone.now()+.055
    if (transition) {
      track.intro(this.band(track),this.next)
      this.next += .42
    }
    this.schedule()
  }
  stop() {
    this.serial++
    this.requested = this.current = undefined
    this.voices.forEach(voice => voice.releaseAll())
  }

  private sample(url: string) {
    const ctx = Tone.getContext().rawContext
    const decode = async () => {
      const response = await fetch(url)
      if (!response.ok) throw new Error('Audio unavailable')
      return ctx.decodeAudioData(await response.arrayBuffer())
    }
    if (url.startsWith('data:')) return decode()
    if (!this.clips.has(url)) this.clips.set(url,decode().catch(error => {
      this.clips.delete(url)
      throw error
    }))
    return this.clips.get(url)!
  }

  /** Fetch one spoken line. Nothing comes back if the browser has not allowed sound yet. */
  async line(url: string) {
    const ctx = Tone.getContext().rawContext
    if (ctx.state !== 'running') return
    const response = await fetch(url)
    if (!response.ok) return
    // Most lines are heard once an evening, so they are not kept in memory.
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
    return () => {
      const source = ctx.createBufferSource(), gain = ctx.createGain()
      source.buffer = buffer
      source.connect(gain)
      Tone.connect(gain,this.speechLevel)
      const over = new Promise<void>(done => {
        source.onended = () => { source.disconnect(); gain.disconnect(); done() }
      })
      source.start()
      return { over, stop() {
        gain.gain.setTargetAtTime(0,ctx.currentTime,.012)
        source.stop(ctx.currentTime+.06)
      } }
    }
  }

  async validateClip(url:string) {
    if (!url.startsWith('data:audio/')) throw new Error('Expected a local audio clip')
    await this.sample(url)
  }

  // Schedule feedback immediately on the effects channel. Resolves to its length in seconds.
  async cue(sound: Cue, hover: boolean, pitch=1): Promise<number> {
    if (!sound) return 0
    const ctx = Tone.getContext().rawContext
    if (ctx.state !== 'running') {
      if (hover) return 0
      await Tone.start()
    }
    if ('sample' in sound) {
      const buffer = await this.sample(sound.sample)
      const src = ctx.createBufferSource(), gain = ctx.createGain()
      src.buffer = buffer
      src.playbackRate.value = pitch
      gain.gain.value = sound.level ?? .45
      src.connect(gain)
      Tone.connect(gain,this.fx)
      src.start()
      return buffer.duration/pitch
    }
    const now = ctx.currentTime+.003
    const {notes,level=.12,decay=.24,step=.055,wave='sine'} = sound
    for (const [i,note] of notes.entries()) {
      const start = now+i*step, hz = pitch*440*2**((note-69)/12)
      // A quieter, shorter overtone supplies the tap of a struck bell.
      for (const [ratio,amp,length] of [[1,level,decay],[2.012,level*.19,decay*.49]]) {
        const osc = ctx.createOscillator(), gain = ctx.createGain()
        osc.type = ratio === 1 ? wave : 'sine'
        osc.frequency.setValueAtTime(hz*ratio,start)
        if(sound.bend) osc.frequency.exponentialRampToValueAtTime(hz*ratio*2**(sound.bend/12),start+Math.min(.065,length*.6))
        gain.gain.setValueAtTime(0,start)
        gain.gain.linearRampToValueAtTime(amp,start+.005)
        gain.gain.exponentialRampToValueAtTime(.0001,start+length)
        osc.connect(gain)
        Tone.connect(gain,this.fx)
        osc.start(start)
        osc.stop(start+length+.01)
      }
    }
    return (notes.length-1)*step+decay
  }

  async join(game: LobbyGame, actor: Character, voice = voiceFor(game,actor)) {
    const epoch = this.joinEpoch
    const level = joinLevel()
    if (!this.audible || voice.kind === 'silent' || !level) return
    await Tone.start()
    if (epoch !== this.joinEpoch) return
    const ctx = Tone.getContext().rawContext
    const pitch = 2**(voice.pitch/12)
    if (voice.kind !== 'signature' && voice.kind !== 'clip') {
      const t = Tone.now()
      const synth = new Tone.Synth({
        oscillator:{type:voice.kind === 'bell' ? 'sine' : voice.kind === 'fart' ? 'sawtooth' : 'triangle'},
        volume: -11 + Tone.gainToDb(level), envelope:{attack:.004,decay:.08,sustain:.25,release:.08}
      }).connect(this.fx)
      if (voice.kind === 'bell') {
        for (const [i,hz] of [660,990,1320].entries()) synth.triggerAttackRelease(hz*pitch,.09,t+.1*i)
      } else {
        const hz = {squeak:720,boing:160,fart:74}[voice.kind]*pitch
        synth.triggerAttackRelease(hz,.35,t)
        synth.frequency.exponentialRampToValueAtTime(hz*2.3,t+.075)
        synth.frequency.exponentialRampToValueAtTime(hz*.61,t+.32)
      }
      this.entrances.add(synth)
      Tone.getContext().setTimeout(() => {
        if (this.entrances.delete(synth)) synth.dispose()
      },1)
      return
    }
    const asset = gamePath(game.id)+'/audio/joins/'+actor.id+'.wav'
    const custom = voice.kind === 'clip' && voice.clip?.startsWith('data:audio/') ? voice.clip : undefined
    const buffer = await this.sample(custom ?? asset)
    if (epoch !== this.joinEpoch) return
    const source = ctx.createBufferSource(), gain = ctx.createGain()
    source.buffer = buffer
    source.playbackRate.value = pitch
    const duration = Math.min(2,buffer.duration/pitch)
    const t = Math.max(Tone.now(),this.joinTime)
    this.joinTime = t+.25
    gain.gain.setValueAtTime(.72*level,t)
    gain.gain.setValueAtTime(.72*level,t+duration*.92)
    gain.gain.linearRampToValueAtTime(0,t+duration)
    source.connect(gain)
    Tone.connect(gain,this.fx)
    source.start(t)
    source.stop(t+duration)
    this.entrances.add(source)
    source.onended = () => {
      this.entrances.delete(source)
      source.disconnect()
      gain.disconnect()
    }
  }
}
