import type { Cue, RoundEffect } from '../../core/feedback'

// Pack defaults in C major. A game can replace any of them in its audio/round.ts.
export const effects: Record<RoundEffect,Cue> = {
  start:   { notes:[60,64,67,72], step:.07, decay:.3, wave:'triangle' },
  sent:    { notes:[79,86], step:.05, decay:.16, level:.09 },
  allIn:   { notes:[72,76,79,84,88], step:.06, decay:.3 },
  reveal:  { notes:[55,62,67,74], step:.05, decay:.4, wave:'triangle' },
  voted:   { notes:[67,74], step:.05, decay:.14, level:.09 },
  caught:  { notes:[60,64,67,72,76,79], step:.08, decay:.45, level:.14 },
  escaped: { notes:[72,71,70,69,63], step:.13, decay:.35, wave:'triangle' },
  win:     { notes:[67,67,67,72,76,79], step:.1, decay:.45, level:.14 },
  tie:     { notes:[72,76,72,76], step:.12, decay:.25 },
  final:   { notes:[60,64,67,72,67,72,76,79,84], step:.11, decay:.6, level:.15 },
}
