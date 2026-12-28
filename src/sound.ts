import { buttons } from './audio/buttons'
import { effects } from './audio/round'
import type { Feedback, ButtonSounds, RoundEffect, RoundSounds } from '../core/feedback'
import { Mixer, type MusicState, type Track } from '../core/audio'
import type { Character, LobbyGame } from '../core/game'
import { preferences } from '../core/preferences'
import { shelfMusic } from './audio/music'
import { Announcer, type Playing, type Voice } from '../core/Announcer'
import { voicePacks } from './recordings'

const player = new Mixer()
const mix = {volume:.7,music:.9,effects:.9,voice:1}
const channels=Object.keys(mix) as (keyof typeof mix)[]
function adjust(change:Partial<typeof mix>){
  for(const key of channels){
    const value=change[key]
    if(typeof value==='number' && Number.isFinite(value)) mix[key]=Math.max(0,Math.min(1,value))
  }
}
let muted=false, voiced=true, captions=false, timerSounds=true
try {
  const saved = JSON.parse(localStorage.getItem('phaser-prefs') || '{}')
  adjust(saved.mix ?? {volume:saved.volume})
  if (typeof saved.motion === 'boolean') preferences.motion = saved.motion
  muted = saved.muted === true
  voiced = saved.voice !== false
  captions = saved.captions === true
  timerSounds = saved.timerSounds !== false
} catch {}
player.mix(muted,mix.volume,mix)
document.body.classList.toggle('host-captions',captions)

const audible=()=> !muted && mix.volume>0
const speaking=()=> audible() && voiced && mix.voice>0

// Only authored host scripts are captioned. The TV already shows public questions.
function caption(text:string,seconds:number,playing?:Playing):Playing {
  const label=document.createElement('div')
  label.className='host-caption'
  label.textContent=text
  document.body.append(label)
  let timer:number|undefined
  let finish:(()=>void)|undefined
  const over=playing?.over ?? new Promise<void>(resolve=>{
    finish=resolve
    timer=window.setTimeout(resolve,seconds*1000)
  })
  void over.then(()=>label.remove())
  return {over,stop(){
    label.remove()
    clearTimeout(timer)
    finish?.()
    playing?.stop()
  }}
}

/** The host's voice. Clips are fetched one by one when they are needed, and only on the TV. */
const recordings = Object.entries(voicePacks).flatMap(([folder,lines]) =>
  lines.map(line=>({...line,file:folder+'/audio/ui/'+line.id+'.mp3'})))
const speaker:Voice = {
  async load(id) {
    const clip = recordings.find(line=>line.id===id)
    if (!clip) return
    const script='script' in clip && typeof clip.script==='string' ? clip.script : ''
    if (!speaking()) return captions && script ? ()=>caption(script,clip.seconds) : undefined
    if('text' in clip && typeof clip.text==='string'){
      const text=clip.text
      return ()=>speakLocal(text,id,clip.seconds*1000+700)
    }
    const play = await player.line(clip.file).catch(()=>undefined)
    return () => {
      if(!play || !speaking()) return captions && script ? caption(script,clip.seconds) : undefined
      const {over,stop} = play()
      // The page says who is talking, for tests and for styles.
      document.body.dataset.saying = id
      const quiet = () => { if (document.body.dataset.saying === id) delete document.body.dataset.saying }
      void over.then(quiet)
      const playing = {over,stop() { stop(); quiet() }}
      return captions && script ? caption(script,clip.seconds,playing) : playing
    }
  },
  duck: on => player.underline(on && speaking()),
}
export const announcer = new Announcer(recordings,speaker)
announcer.on = speaking() || captions

// Some browsers only begin discovering voices on the first request.
try { if(announcer.on) window.speechSynthesis?.getVoices() } catch { /* Optional on TV browsers. */ }

// Use only an installed voice. No names, room details or gameplay go to a speech service.
function speakLocal(text:string,id:string,maxMs:number):Playing|undefined {
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return
  const synth=window.speechSynthesis
  if (synth.speaking || synth.pending || synth.paused) return
  const voice=synth.getVoices().find(v=>v.localService && /^en(-|$)/i.test(v.lang))
  if (!voice) return
  const line=new SpeechSynthesisUtterance(text)
  line.voice=voice
  line.lang=voice.lang
  line.volume=mix.volume*mix.voice
  line.rate=1.08
  let done:()=>void
  const over=new Promise<void>(resolve=>{done=resolve})
  // A slow voice must not speak an obsolete number or block the next announcement.
  let timer=window.setTimeout(stop,650)
  function finish() {
    clearTimeout(timer)
    line.onend=line.onerror=line.onstart=null
    delete document.body.dataset.saying
    done()
  }
  function stop() {
    finish()
    synth.cancel()
  }
  line.onstart=()=>{
    clearTimeout(timer)
    timer=window.setTimeout(stop,maxMs)
    document.body.dataset.saying=id
  }
  line.onend=line.onerror=finish
  try { synth.speak(line) } catch { finish(); return }
  return {over,stop}
}

// A deadline can't wait for a fetch. Only keep the current game's two warnings.
let warnings = new Map<number,()=>Playing|undefined>()
let activeGame:string|undefined
function prepareWarnings() {
  const ready=new Map<number,()=>Playing|undefined>()
  warnings=ready
  if (!activeGame || !timerSounds || !announcer.on) return
  for (const seconds of [10,5]) {
    void speaker.load(activeGame+'-countdown-'+seconds).then(play=>{
      if (play) ready.set(seconds,play)
    }).catch(()=>{}) // The ticks and on-screen clock work without speech.
  }
}

let warned=false
/** TV only. Call once per whole second, with -1 to reset on extra time or a pause. */
export function countdown(seconds:number,theme:RoundSounds={}) {
  if(seconds<=0 || seconds>=10) {
    warned=false
    announcer.cancelWarning()
  }
  if(!timerSounds || seconds<0 || seconds>10)return
  if(!warned && (seconds===10 || seconds===5)) {
    const play=warnings.get(seconds)
    const text=seconds===10?'Ten seconds left!':'Five seconds!'
    try {
      warned=announcer.warn(()=>{
        const recorded=play?.()
        if(recorded)return recorded
        const fallback=speaking()?speakLocal(text,'countdown-'+seconds,2200):undefined
        return captions ? caption(text,1.4,fallback) : fallback
      })
    } catch { /* Ticks still work. */ }
  }
  if(!audible() || !mix.effects)return
  const event=seconds===0?'timeout':seconds<=3?'doubleTick':seconds<=5?'hurry':'tick'
  void player.cue(theme[event] ?? effects[event],true).catch(()=>{})
}

let lastFocus = -Infinity
export function feedback(event: Feedback, theme: ButtonSounds) {
  if (!audible() || !mix.effects) return
  if (event === 'focus') {
    if (performance.now()-lastFocus < 90) return
    lastFocus = performance.now()
  }
  const pitch = event==='focus'||event==='down' ? 1+(Math.random()-.5)*.028 : 1
  void player.cue(theme[event] ?? buttons[event],event === 'focus',pitch)
    .catch(() => console.warn('Could not play button feedback.'))
}

export function soundtrack(track: Track = shelfMusic) {
  player.cancelJoins()
  announcer.stop()
  void player.play(track).catch(() => console.warn('Audio will retry on the next selection.'))
}
export function entrance(game: LobbyGame, actor: Character) {
  void player.join(game,actor).catch(() => console.warn('Could not play this entrance.'))
}

function save(refreshVoice:boolean) {
  player.mix(muted,mix.volume,mix)
  document.body.classList.toggle('host-captions',captions)
  if(refreshVoice)announcer.stop()
  announcer.on = speaking() || captions
  if(refreshVoice)prepareWarnings()
  try {
    localStorage.setItem('phaser-prefs', JSON.stringify({mix,muted,voice:voiced,captions,timerSounds,motion:preferences.motion}))
  } catch {}
}
/** The sound switch on the TV during a match. Turning it on always gives something to hear. */
export const mute = {
  on: audible,
  toggle() {
    muted = mute.on()
    if (!muted && mix.volume <= 0) mix.volume = 0.5
    save(true)
  },
}
/** What the settings show and change. */
export const levels = {
  get mix() { return mix as Readonly<typeof mix> },
  get sound() { return !muted },
  get announcer() { return voiced },
  get captions() { return captions },
  get timerSounds() { return timerSounds },
  set(change:Partial<typeof mix> & {sound?:boolean; announcer?:boolean; motion?:boolean; captions?:boolean; timerSounds?:boolean}) {
    const wasSpeaking=speaking()
    adjust(change)
    if (change.sound !== undefined) muted = !change.sound
    voiced = change.announcer ?? voiced
    captions = change.captions ?? captions
    timerSounds = change.timerSounds ?? timerSounds
    preferences.motion = change.motion ?? preferences.motion
    save(wasSpeaking!==speaking() || change.captions!==undefined || change.timerSounds!==undefined)
  }
}

export function score(track:Track,state:MusicState,join=false) {
  player.respond(track,state,join)
}

export function scoredRound(active:boolean,game:string){
  const next=active?game:undefined
  if(activeGame!==next){
    activeGame=next
    prepareWarnings()
  }
  if(active)player.cancelJoins()
  // Player stories are gameplay audio, so the master still controls them directly.
  return muted ? 0 : mix.volume
}

export function duck(quiet:boolean) { player.duck(quiet) }

/** Nobody talks over these. */
const stings:RoundEffect[] = ['caught','escaped','win','tie','final']
export function roundEffect(event:RoundEffect,theme:RoundSounds = {}) {
  if (!audible() || !mix.effects || event==='extended'&&!timerSounds) return
  const sting = stings.includes(event)
  // The clip may still be loading. Its real length follows.
  if (sting) announcer.after(1)
  void player.cue(theme[event] ?? effects[event],false)
    .then(seconds => { if (sting) announcer.after(seconds) })
    .catch(() => console.warn('Could not play a round effect.'))
}
