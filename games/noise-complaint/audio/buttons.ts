import type { ButtonSounds } from '../../../core/feedback'

// Quiet footsteps in E, until somebody rings the bell.
export const buttons:ButtonSounds = {
  focus:  { notes:[64], wave:'triangle', decay:.06, level:.06 },
  down:   { bend:-8,  notes:[52], wave:'triangle', decay:.07, level:.09 },
  select: { bend:2,  notes:[64,70,71], wave:'triangle', step:.05, decay:.14 },
  launch: { sample:'games/noise-complaint/audio/ui/doorbell.mp3', level:.4 },
  back:   { notes:[71,70,64], wave:'triangle', step:.05, decay:.12, level:.1 },
}
