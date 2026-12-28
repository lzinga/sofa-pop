import { clockSounds } from '../../../src/audio/clock'
import type { RoundSounds } from '../../../core/feedback'

const clip = (name:string,level:number) => ({sample:'games/front-page-faces/audio/ui/'+name+'.mp3',level})

// The brass fanfares live in music.ts. These are the noises of a busy newsroom.
export const effects:RoundSounds = {
  ...clockSounds(77,'sine',-12,0.1),
  start:  clip('newsbell',.4),   // "Extra! Extra!"
  sent:   clip('shutter',.5),
  allIn:  clip('typing',.45),    // last line typed, then the carriage bell
  reveal: clip('press',.45),
  page:   { notes:[45,38], wave:'triangle', step:.012, decay:.17, level:.34 },   // thud, on the doorstep
  encore: clip('flashes',.5),    // the photographers love it
  voted:  clip('key',.45),
  win:    clip('scoop',.5),      // paper out, rubber stamp, ding, applause
  tie:    clip('phones',.45),    // two desk phones argue, then both hang up
  final:  clip('extra',.55),     // drum roll, brass, camera flashes and a cheer
}
