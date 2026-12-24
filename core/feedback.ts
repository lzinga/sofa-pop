/** A game can replace any cue, point to an existing sound, or silence it. */
export type Feedback = 'focus' | 'down' | 'select' | 'launch' | 'back'
export type Cue = false | {
  notes: readonly number[]     // MIDI pitches
  wave?: 'sine' | 'triangle'
  step?: number               // seconds between notes
  decay?: number
  level?: number
} | { sample: string; level?: number }
export type ButtonSounds = Partial<Record<Feedback,Cue>>
export const feedbackEvent = 'party:feedback'
