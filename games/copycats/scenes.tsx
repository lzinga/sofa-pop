import { Button, px } from '../../core/menu/parts'
import { preferences } from '../../core/preferences'
import type { RoundEffect } from '../../core/feedback'
import { gamePages } from '../../src/quickGame'
import { duck, roundEffect } from '../../src/sound'
import { buttons } from './audio/buttons'
import { title, lobby } from './audio/music'
import { calmEffects, effects, solo, unmask, voice } from './audio/round'
import { Cafe } from './Cafe'
import { game } from './game'
import { poses } from './poses'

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

/** The painted spotlights and bulbs of the title screen glow. */
const Footlights = () => <div class="footlights" aria-hidden="true">
  <div class="beam leftBeam"/><div class="beam rightBeam"/>
  <div class="glassShine"/><div class="glassShine smallGlass"/>
  {[172,1428].map(x => <i class="lens" style={{left:px(x)}}/>)}
  {[163,287,412,548,687,823,958,1096,1235,1377,1500].map((x,i) => <i class="glow" style={{left:px(x),'--i':i}}/>)}
</div>

const picture = 'games/copycats/art/menu.webp'

export const tv = gamePages(game,{
  colors: ['#20b7a6','#00616d'], sound: {title,lobby,buttons,effects},
  // The illustration has room for three buttons. menu.scss puts them there.
  title: {files: [picture], view: ({play,rules,leave}) => <>
    <img src={picture} alt=""/>
    <Footlights/>
    <Button class="printed gold play" icon="play" tone="launch" onClick={play}>Play</Button>
    <Button class="printed rules" onClick={rules}>How to play</Button>
    <Button class="printed back" tone="back" onClick={leave}>Back to shelf</Button>
  </>},
  lobby: {decor: Cafe, picker: 'Pick your cat', poses, effect: react}
})
