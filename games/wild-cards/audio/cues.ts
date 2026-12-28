import { clockSounds } from '../../../src/audio/clock'
import type { ButtonSounds, RoundSounds } from '../../../core/feedback'

export const buttons:ButtonSounds={
  focus:{notes:[81],decay:.05,level:.045},
  down:{ bend:-8, notes:[48],decay:.07,level:.085,wave:'triangle'},
  select:{ bend:2, notes:[69,76],step:.045,decay:.12,wave:'triangle'},
  launch:{notes:[64,69,76,81],step:.048,decay:.18,wave:'triangle'},
  back:{notes:[76,69,57],step:.045,decay:.09}
}
export const effects:RoundSounds={
  ...clockSounds(69,'sine',6,0.12),
  start:{notes:[53,60,65,69],step:.058,decay:.2,wave:'triangle',level:.12},
  allIn:{notes:[72,77,81],step:.08,decay:.24,level:.1},
  page:{notes:[65,72,77],step:.065,decay:.18,wave:'triangle',level:.12},
  tie:{notes:[69,72,69,72],step:.115,decay:.22,level:.105},
  sent: { notes:[64,69], wave:'sine', bend:5, decay:0.135, level:0.098, step:0.046 },
  card:{notes:[57,69],step:.04,decay:.1,level:.09,wave:'triangle'},
  reveal:{notes:[64,69,73,76,81],step:.038,decay:.16,wave:'triangle'},
  voted: { notes:[76,69], wave:'sine', bend:-4, decay:0.115, level:0.09, step:0.048 },
}
