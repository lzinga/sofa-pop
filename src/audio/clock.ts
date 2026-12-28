import type { RoundSounds } from '../../core/feedback'

/** One short pulse, then a brighter pulse, then a pair. Keep speech clear above them. */
export function clockSounds(key:number,wave:'sine'|'triangle',bend:number,step:number) {
  return {
    tick: { notes:[key], wave, bend, decay:.085, level:.068 },
    hurry: { notes:[key+7], wave, bend, decay:.105, level:.09 },
    doubleTick: { notes:[key+12,key+7], wave, bend, step, decay:.1, level:.098 },
    timeout: { notes:[key+7,key,key-12], wave, bend:-3, step:.085, decay:.23, level:.12 },
    extended: { notes:[key,key+7,key+12], wave, bend:2, step:.055, decay:.195, level:.092 }
  } satisfies RoundSounds
}
