import type { ButtonSounds } from '../../../core/feedback'

// Short, plucked minor thirds fit the detective theme.
export const buttons: ButtonSounds = {
  focus:  { notes:[74], wave:'triangle', decay:.085, level:.055 },
  down:   { bend:-8,  notes:[62], wave:'triangle', decay:.063, level:.078 },
  select: { bend:2,  notes:[74,77], wave:'triangle', step:.072, decay:.18 },
  launch: { notes:[69,72,73,74], step:.065, decay:.23, level:.1 },
  back:   { notes:[69,65,62], wave:'triangle', step:.053, decay:.15 },
}
