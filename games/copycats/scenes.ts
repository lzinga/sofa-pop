import { decorate } from './backdrop'
import { preview } from '../../src/preview'
import { showGuide } from '../../core/Guide'
import { countdown, announcer, duck, mute, roundEffect, score, scoredRound } from '../../src/sound'
import { connection } from '../../src/connection'
import { buttons } from './audio/buttons'
import { PartyScene, preferences } from '../../core/PartyScene'
import type { RoundEffect } from '../../core/feedback'
import { LobbyScene } from '../../core/LobbyScene'
import { illustratedMenu } from '../../core/IllustratedMenu'
import assets from './assets.json'
import layout from './art/menu/layout.json'
import { entrance, soundtrack, settings } from '../../src/sound'
import { game } from './game'
import { title, lobby } from './audio/music'
import { calmEffects, effects, solo, unmask, voice } from './audio/round'
import { poses } from './poses'

function leave(s: PartyScene) {
  soundtrack()
  s.go('shelf')
}

const writingNow = () => {
  const screen = document.getElementById('partyRound')?.dataset
  return screen?.phase === 'step' && screen.step !== 'vote'
}

// Cats who answer together take turns, so everyone gets heard. Returns the wait in milliseconds.
let floor = 0
function speak(actor?: number) {
  const now = performance.now(), wait = Math.max(0,floor-now)
  floor = now+wait+350
  const say = () => roundEffect('sent',voice(actor))
  if (wait) window.setTimeout(() => { if (writingNow()) say() },wait)
  else say()
  return wait
}

// The band drops out while the cats sweat, then comes back for the verdict.
let hush: number|undefined, purr: number|undefined, writing = true
function react(event: RoundEffect, actor?: number) {
  clearTimeout(purr)
  if (event === 'start') writing = true
  if (event === 'reveal') writing = false
  const verdict = event === 'caught' || event === 'escaped'
  const suspense = verdict && preferences.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches
  const screen = document.getElementById('partyRound')
  if (verdict && screen) screen.dataset.verdict = event
  if (hush !== undefined) {
    clearTimeout(hush)
    hush = undefined
    duck(false)
  }
  if (suspense) {
    duck(true)
    hush = window.setTimeout(() => { hush = undefined; duck(false) },unmask*1000+500)
  }
  if (event === 'sent') { speak(actor); return }
  if (event === 'allIn' && writing) {
    // The last cat speaks up like the others, then the whole café purrs.
    purr = window.setTimeout(() => { if (writingNow()) roundEffect('allIn',effects) },speak(actor)+solo*1000)
    return
  }
  roundEffect(event,suspense ? effects : calmEffects)
}

class Copycats extends PartyScene {
  protected buttonSounds = buttons
  constructor() { super(game.id) }
  create() {
    soundtrack(title)
    this.describe('Copycats. Play, How to play, Back to shelf. Operation Second Dinner')
    // The default atlas frame is the marquee. The complete illustration spans all frames.
    this.stage.add(this.add.image(800,450,game.id+':menu','__BASE').setDisplaySize(1600,900))
    illustratedMenu(this,layout,{
      play: { text:'Play', size:98, icon:'play', fill:0xffce12, tone:'launch',
        run:() => this.go(game.id+'-lobby','zoom') },
      help: { text:'How to play', size:71, run:() => showGuide(this,game,undefined,undefined,announcer) },
      back: { text:'Back to shelf', size:68, tone:'back', run:() => leave(this) }
    })
    this.back(() => leave(this))
  }
}

class CopycatsLobby extends LobbyScene {
  constructor() {
    super({
      manifest: game, connection, preview, roundAudio:scoredRound, duck, mute, voice:announcer,countdown,
      effect:react, buttonSounds:buttons, picker: 'Pick your cat', poses,
      decorate, background: ['#20b7a6','#00616d'], cheer: 'cheer',
      music: () => soundtrack(lobby),
      score:state=>score(lobby,state),
      sound: i => {
        score(lobby,{phase:'lobby',progress:0},true)
        entrance(game,game.cast[i])
      },
      settings, leave
    })
  }
}

export const tv = {game, assets, scenes:[new Copycats(), new CopycatsLobby()] as PartyScene[]}
