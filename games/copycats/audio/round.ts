import { clockSounds } from '../../../src/audio/clock'
import type { RoundSounds } from '../../../core/feedback'
import { gamePath } from '../../../core/game'
import { game } from '../game'

const ui = gamePath(game.id)+'/audio/ui/'

/** Seconds of tiptoe before the unmasking. Matches --unmask in round/unmasking.scss and the hit in both long clips. */
export const unmask = 2

// Everything sits in the café's D minor so it can land on top of the band.
export const effects: RoundSounds = {
  ...clockSounds(74,'triangle',-7,0.19),
  start:   { notes:[62,65,69,72,76], wave:'triangle', step:.085, decay:.42, level:.13 },
  sent:    { notes:[81,77], step:.06, decay:.14, level:.09 },   // only if a cat has no voice clip
  allIn:   { sample:ui+'allin.mp3', level:.55 },
  reveal:  { notes:[50,53,56,59,62,65], wave:'triangle', step:.06, decay:.34, level:.13 },
  card:    { sample:'src/audio/ui/pop.mp3', level:.22 },   // one more clue on the table
  voted:   { notes:[77,74], step:.06, decay:.13, level:.06 },
  caught:  { sample:ui+'caught.mp3', level:.6 },
  escaped: { sample:ui+'escaped.mp3', level:.6 },
  final:   { notes:[62,65,69,74,73,74,77,81,86], wave:'triangle', step:.11, decay:.6, level:.15 },
}

/** Each cat answers in its own voice, cut and bent from its entrance meow. Every clip is under .7 seconds. */
export const voice = (actor?: number): RoundSounds => {
  const cat = actor === undefined ? undefined : game.cast[actor]
  return cat ? {sent:{ sample:ui+'sent-'+cat.id+'.mp3', level:.5 }} : effects
}
/** Seconds the last cat gets before the "everyone is in" purr. */
export const solo = .6

/** With less motion the answer shows at once, so the sound skips the tiptoe too. */
export const calmEffects: RoundSounds = {
  ...effects,
  caught:  { sample:ui+'hiss.mp3', level:.4 },
  escaped: { sample:ui+'meow.mp3', level:.45 },
}
