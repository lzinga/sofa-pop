import type { Feedback, Cue } from '../../core/feedback'

// A soft, bright C major chord. Navigation only plays a single bell.
export const buttons: Record<Feedback,Cue> = {
  focus:  { notes:[79], decay:.105, level:.052 },
  down:   { bend:-8,  notes:[67], decay:.075, level:.075 },
  select: { bend:2,  notes:[76,84], step:.059, decay:.26 },
  launch: { notes:[72,76,79,84], step:.069, decay:.38, level:.115 },
  back:   { notes:[76,72], step:.065, decay:.21, level:.095 },
}
