import { clockSounds } from '../../../src/audio/clock'
import type { ButtonSounds, RoundSounds } from '../../../core/feedback'

export const buttons:ButtonSounds={
  focus:{notes:[74],decay:.05,level:.045},
  down:{ bend:-8, notes:[50],decay:.07,level:.085,wave:'triangle'},
  select:{ bend:2, notes:[67,74],step:.05,decay:.12,wave:'triangle'},
  launch:{notes:[62,67,71,79],step:.055,decay:.18,wave:'triangle'},
  back:{notes:[74,67,59],step:.05,decay:.1}
}
export const effects:RoundSounds={
  ...clockSounds(79,'triangle',-3,0.14),
  voted: { notes:[67,74], wave:'triangle', bend:-5, decay:0.105, level:0.09, step:0.055 },
  start:{notes:[55,62,67,71],step:.07,decay:.2,wave:'triangle',level:.12},
  sent: { notes:[74,79], wave:'triangle', bend:5, decay:0.135, level:0.098, step:0.046 },
  allIn:{notes:[67,71,74,79],step:.07,decay:.22,level:.1},
  reveal:{notes:[59,62,66,71],step:.05,decay:.18,wave:'triangle',level:.11},
  page:{notes:[66,71,78],step:.07,decay:.2,wave:'triangle',level:.12},
  win:{notes:[67,71,74,79,83],step:.08,decay:.26,wave:'triangle',level:.13},
  tie:{notes:[71,74,71,74],step:.11,decay:.2,level:.1},
  final:{notes:[55,67,71,74,79],step:.09,decay:.34,wave:'triangle',level:.14}
}
