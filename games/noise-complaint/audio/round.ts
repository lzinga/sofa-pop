import type { RoundSounds } from '../../../core/feedback'

const clip = (name:string,level:number) => ({sample:'games/noise-complaint/audio/ui/'+name+'.mp3',level})

// The library doubles as the room's sound effects. Anything mid-round stays small so it never gives a story away.
export const effects:RoundSounds = {
  start:  clip('doorbell',.45),
  sent:   { notes:[64,71], wave:'triangle', step:.06, decay:.12, level:.11 },
  allIn:  { notes:[64,70,71,76,83], step:.07, decay:.3 },
  reveal: clip('creak',.45),
  voted:  { notes:[52,52], wave:'triangle', step:.11, decay:.08, level:.16 }, // knock knock
  win:    clip('party',.5),
  tie:    clip('trombone',.45),
  final:  clip('rimshot',.5),
}
