import type { ButtonSounds } from '../../../core/feedback'

const key = 'games/front-page-faces/audio/ui/key.mp3'

// A real typewriter key goes down, then a bright desk chime in F answers.
export const buttons:ButtonSounds = {
  focus:  { notes:[77], decay:.07, level:.05 },
  down:   { sample:key, level:.2 },
  select: { bend:2,  notes:[77,81], step:.06, decay:.2 },
  launch: { notes:[72,77,81,84], step:.06, decay:.3, level:.11 },
  back:   { notes:[77,72], step:.06, decay:.17, level:.09 },
}
