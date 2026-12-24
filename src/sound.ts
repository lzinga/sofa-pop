import { buttons } from './audio/buttons'
import { effects } from './audio/round'
import type { Feedback, ButtonSounds, RoundEffect, RoundSounds } from '../core/feedback'
import { Mixer, type MusicState, type Track } from '../core/audio'
import type { Character, LobbyGame } from '../core/game'
import { PartyScene, preferences, gold } from '../core/PartyScene'
import { shelfMusic } from './audio/music'

const player = new Mixer()
let volume = 0.7, muted = false
try {
  const saved = JSON.parse(localStorage.getItem('phaser-prefs') || '{}')
  if (Number.isFinite(saved.volume)) volume = Math.max(0,Math.min(1,saved.volume))
  if (typeof saved.motion === 'boolean') preferences.motion = saved.motion
  muted = saved.muted === true
} catch {}
player.mix(muted,volume)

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
  void player.play(track).catch(() => console.warn('Audio will retry on the next selection.'))
}
export function entrance(game: LobbyGame, actor: Character) {
  void player.join(game,actor).catch(() => console.warn('Could not play this entrance.'))
}

export function settings(s: PartyScene) {
  s.open('Settings',780,590)
  const apply = () => {
    player.mix(muted,volume)
    try {
      localStorage.setItem('phaser-prefs', JSON.stringify({volume,muted,motion:preferences.motion}))
    } catch {}
    level.setText('Volume   ' + Math.round(volume * 100) + '%')
    mute.label.setText(muted ? 'Sound off' : 'Sound on')
    motion.label.setText(preferences.motion ? 'Full motion' : 'Less motion')
  }
  const level = s.label(800,338,'',37)
  const adjust = (steps: number) => {
    volume = Math.max(0,Math.min(10,Math.round(volume*10)+steps))/10
    apply()
  }
  s.button(566,338,92,'−',() => adjust(-1))
  s.button(1034,338,92,'+',() => adjust(1))
  const mute = s.button(635,450,275,'',() => { muted = !muted; apply() })
  const motion = s.button(965,450,275,'',() => { preferences.motion = !preferences.motion; apply() })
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

export function roundEffect(event:RoundEffect,theme:RoundSounds = {}) {
  if (muted || volume <= 0) return
  void player.cue(theme[event] ?? effects[event],false)
    .catch(() => console.warn('Could not play a round effect.'))
}
