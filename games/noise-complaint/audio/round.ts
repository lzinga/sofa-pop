import { clockSounds } from '../../../src/audio/clock'
import type { RoundSounds } from '../../../core/feedback'

const clip = (name:string,level:number) => ({sample:'games/noise-complaint/audio/ui/'+name+'.mp3',level})

// The library doubles as the room's sound effects. Anything mid-round stays small so it never gives a story away.
export const effects:RoundSounds = {
  ...clockSounds(64,'triangle',-9,0.23),
  start:  clip('doorbell',.45),
  sent: { notes:[59,64], wave:'triangle', bend:5, decay:0.135, level:0.098, step:0.046 },
  allIn:  { notes:[64,70,71,76,83], step:.07, decay:.3 },
  reveal: clip('creak',.45),
  voted:  { notes:[52,52], wave:'triangle', step:.11, decay:.08, level:.16 }, // knock knock
  win:    clip('party',.5),
  tie:    clip('trombone',.45),
  final:  clip('rimshot',.5),
}
