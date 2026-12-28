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
let volume = 0.7, muted = false, voiced = true
try {
  const saved = JSON.parse(localStorage.getItem('phaser-prefs') || '{}')
  if (Number.isFinite(saved.volume)) volume = Math.max(0,Math.min(1,saved.volume))
  if (typeof saved.motion === 'boolean') preferences.motion = saved.motion
  muted = saved.muted === true
  voiced = saved.voice !== false
} catch {}
player.mix(muted,volume)

/** The host's voice. Clips are fetched one by one when they are needed, and only on the TV. */
const recordings = Object.entries(voicePacks).flatMap(([folder,lines]) =>
  lines.map(line=>({...line,file:folder+'/audio/ui/'+line.id+'.mp3'})))
const speaker:Voice = {
  async load(id) {
    if (muted || volume <= 0) return
    const clip = recordings.find(line=>line.id===id)
    if (!clip) return
    if('text' in clip && typeof clip.text==='string'){
      const text=clip.text
      return ()=>speakLocal(text,id,clip.seconds*1000+700)
    }
    const play = await player.line(clip.file)
    return play && (() => {
      const {over,stop} = play()
      // The page says who is talking, for tests and for styles.
      document.body.dataset.saying = id
      const quiet = () => { if (document.body.dataset.saying === id) delete document.body.dataset.saying }
      void over.then(quiet)
      return {over,stop() { stop(); quiet() }}
    })
  },
  duck: on => player.underline(on),
}
export const announcer = new Announcer(recordings,speaker)
announcer.on = voiced && !muted && volume > 0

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
  line.volume=volume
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
  if (!activeGame || !announcer.on) return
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
  if(muted || volume<=0 || seconds<0 || seconds>10)return
  if(!warned && (seconds===10 || seconds===5)) {
    const play=warnings.get(seconds)
    try { warned=announcer.warn(play ?? (()=>speakLocal(seconds===10?'Ten seconds left!':'Five seconds!','countdown-'+seconds,2200))) } catch { /* Ticks still work. */ }
  }
  const event=seconds===0?'timeout':seconds<=3?'doubleTick':seconds<=5?'hurry':'tick'
  void player.cue(theme[event] ?? effects[event],true).catch(()=>{})
}

let lastFocus = -Infinity
export function feedback(event: Feedback, theme: ButtonSounds) {
  if (muted || volume <= 0) return
  if (event === 'focus') {
    if (performance.now()-lastFocus < 90) return
    lastFocus = performance.now()
  }
  void player.cue(theme[event] ?? buttons[event],event === 'focus')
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

function save() {
  player.mix(muted,volume)
  const wasOn=announcer.on
  announcer.on = voiced && !muted && volume > 0
  if(announcer.on!==wasOn) prepareWarnings()
  try {
    localStorage.setItem('phaser-prefs', JSON.stringify({volume,muted,voice:voiced,motion:preferences.motion}))
  } catch {}
}
/** The sound switch on the TV during a match. Turning it on always gives something to hear. */
export const mute = {
  on: () => !muted && volume > 0,
  toggle() {
    muted = mute.on()
    if (!muted && volume <= 0) volume = 0.5
    save()
  },
}
/** What the settings show and change. */
export const levels = {
  get volume() { return volume },
  get sound() { return !muted },
  get announcer() { return voiced },
  set(change:{volume?:number; sound?:boolean; announcer?:boolean; motion?:boolean}) {
    volume = Math.max(0,Math.min(1,change.volume ?? volume))
    if (change.sound !== undefined) muted = !change.sound
    voiced = change.announcer ?? voiced
    preferences.motion = change.motion ?? preferences.motion
    save()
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
  return muted ? 0 : volume
}

export function duck(quiet:boolean) { player.duck(quiet) }

/** Nobody talks over these. */
const stings:RoundEffect[] = ['caught','escaped','win','tie','final']
export function roundEffect(event:RoundEffect,theme:RoundSounds = {}) {
  if (muted || volume <= 0) return
  const sting = stings.includes(event)
  // The clip may still be loading. Its real length follows.
  if (sting) announcer.after(1)
  void player.cue(theme[event] ?? effects[event],false)
    .then(seconds => { if (sting) announcer.after(seconds) })
    .catch(() => console.warn('Could not play a round effect.'))
}
