import type { ButtonSounds, RoundSounds } from '../../../core/feedback'

export const buttons:ButtonSounds={
  focus:{notes:[74],decay:.05,level:.045},
  down:{notes:[50],decay:.07,level:.085,wave:'triangle'},
  select:{notes:[67,74],step:.05,decay:.12,wave:'triangle'},
  launch:{notes:[62,67,71,79],step:.055,decay:.18,wave:'triangle'},
  back:{notes:[74,67,59],step:.05,decay:.1}
}
export const effects:RoundSounds={
  start:{notes:[55,62,67,71],step:.07,decay:.2,wave:'triangle',level:.12},
  sent:{notes:[79,74],step:.04,decay:.08,level:.05},
  allIn:{notes:[67,71,74,79],step:.07,decay:.22,level:.1},
  reveal:{notes:[59,62,66,71],step:.05,decay:.18,wave:'triangle',level:.11},
  page:{notes:[66,71,78],step:.07,decay:.2,wave:'triangle',level:.12},
  win:{notes:[67,71,74,79,83],step:.08,decay:.26,wave:'triangle',level:.13},
  tie:{notes:[71,74,71,74],step:.11,decay:.2,level:.1},
  final:{notes:[55,67,71,74,79],step:.09,decay:.34,wave:'triangle',level:.14}
}
