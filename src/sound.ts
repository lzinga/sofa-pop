import { buttons } from './audio/buttons'
import { effects } from './audio/round'
import type { Feedback, ButtonSounds, RoundEffect, RoundSounds } from '../core/feedback'
import { Mixer, type MusicState, type Track } from '../core/audio'
import type { Character, LobbyGame } from '../core/game'
import { PartyScene, preferences, gold } from '../core/PartyScene'
import { shelfMusic } from './audio/music'
import { Announcer, type Playing } from '../core/Announcer'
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
export const announcer = new Announcer(recordings,{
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
})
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

let warned=false
/** TV only. Call once per whole second, with -1 to reset on extra time or a pause. */
export function countdown(seconds:number) {
  if(seconds<=0 || seconds>=10) {
    warned=false
    announcer.cancelWarning()
  }
  if(muted || volume<=0 || seconds<0 || seconds>10)return
  if(!warned && (seconds===10 || seconds===5)) {
    try { warned=announcer.warn(()=>speakLocal(seconds===10?'Ten seconds left!':'Five seconds!','countdown-'+seconds,2200)) } catch { /* Ticks still work. */ }
  }
  // The final five beats brighten, then the last three double up like a stopwatch.
  const pitch=seconds>5 ? 79 : 81+(5-seconds)*2
  const notes=seconds===0 ? [88,76] : seconds<=3 ? [pitch,pitch] : [pitch]
  void player.cue({
    notes, wave:'triangle', step:seconds===0 ? .11 : .23,
    decay:seconds===0 ? .32 : .095, level:seconds===0 ? .15 : seconds<=5 ? .115 : .075,
  },true).catch(()=>{})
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
  announcer.on = voiced && !muted && volume > 0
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
export function settings(s: PartyScene) {
  s.open('Settings',780,590)
  const apply = () => {
    save()
    level.setText('Volume   ' + Math.round(volume * 100) + '%')
    sound.label.setText(muted ? 'Sound off' : 'Sound on')
    voice.label.setText(voiced ? 'Announcer on' : 'Announcer off')
    motion.label.setText(preferences.motion ? 'Full motion' : 'Less motion')
  }
  const level = s.label(800,338,'',37)
  const adjust = (steps: number) => {
    volume = Math.max(0,Math.min(10,Math.round(volume*10)+steps))/10
    apply()
  }
  s.button(566,338,92,'−',() => adjust(-1))
  s.button(1034,338,92,'+',() => adjust(1))
  const sound = s.button(560,450,212,'',() => { muted = !muted; apply() })
  const voice = s.button(800,450,236,'',() => { voiced = !voiced; apply() })
  const motion = s.button(1040,450,212,'',() => { preferences.motion = !preferences.motion; apply() })
  s.button(800,556,300,'Sound studio',() => window.open('studio.html','_blank','noopener'))
  s.button(800,668,245,'Done',() => s.dismiss(), gold)
  apply()
}

export function score(track:Track,state:MusicState,join=false) {
  player.respond(track,state,join)
}

export function scoredRound(active:boolean){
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
