import { render } from 'preact'
import { Mixer } from '../../core/audio'
import type { Feedback } from '../../core/feedback'
import { buttons } from '../audio/buttons'
import { shelf } from '../catalog'
import { Shelf } from './Shelf'

// A trial of the menus without Phaser. See Replacing Phaser in docs/superpowers/plans/.
const saved = (() => { try { return JSON.parse(localStorage.getItem('phaser-prefs') || '{}') } catch { return {} } })()
const player = new Mixer()
player.mix(saved.muted === true,Number.isFinite(saved.volume) ? saved.volume : .7)
document.body.classList.toggle('motion',saved.motion ?? !matchMedia('(prefers-reduced-motion: reduce)').matches)

let last = -Infinity
function cue(sound:Feedback) {
  if (saved.muted) return
  if (sound === 'focus') {
    if (performance.now()-last < 90) return
    last = performance.now()
  }
  void player.cue(buttons[sound],sound === 'focus').catch(() => {})
}

/** The other screens are not part of the trial, so say which one would open and come back. */
function leave(where:string) {
  const main = document.querySelector('main')!
  main.inert = true
  main.classList.add('leaving')
  document.body.dataset.opened = where
  setTimeout(() => { main.inert = false; main.classList.remove('leaving') },700)
}

// More tiles than there are games, to see a full shelf or a second page: #12
const count = Number(location.hash.slice(1)) || shelf.length
const games = Array.from({length:count},(_,i) => shelf[i%shelf.length])

void Promise.allSettled([document.fonts.load('36px Lilita'),document.fonts.load('30px Nunito')]).then(() => {
  render(<Shelf games={games} cue={cue} open={game => leave(game.title)} home={() => leave('Home')}
    settings={() => leave('Settings')} practice={location.hostname === 'localhost' ? () => leave('Practice') : undefined}/>,document.body)
  document.body.dataset.ready = ''
})
