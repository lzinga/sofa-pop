import { clockSounds } from './clock'
import type { Cue, RoundEffect } from '../../core/feedback'

// Pack defaults in C major. Clips mix a short fanfare or drum roll with CC0 recordings (see CREDITS.txt).
// A game can replace any of them in its audio/round.ts.
export const effects: Record<RoundEffect,Cue> = {
  ...clockSounds(72,'sine',-4,0.18),
  start:   { notes:[60,64,67,72], step:.07, decay:.3, wave:'triangle' },
  sent:    { sample:'src/audio/ui/pop.mp3', level:.35 },
  allIn:   { notes:[72,76,79,84,88], step:.06, decay:.3 },
  reveal:  { sample:'src/audio/ui/reveal.mp3', level:.32 },
  card:    false,   // one more card is dealt before the vote
  page:    false,   // a card opens on the big screen, for games whose cards are silent
  encore:  false,   // the winner's card opens once more
  voted:   { notes:[67,74], step:.05, decay:.14, level:.09 },
  caught:  { notes:[60,64,67,72,76,79], step:.08, decay:.45, level:.14 },
  escaped: { notes:[72,71,70,69,63], step:.13, decay:.35, wave:'triangle' },
  win:     { sample:'src/audio/ui/applause.mp3', level:.42 },
  tie:     { notes:[72,76,72,76], step:.12, decay:.25 },
  final:   { sample:'src/audio/ui/cheer.mp3', level:.5 },
}
