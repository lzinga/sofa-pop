/** A game can replace any cue, point to an existing sound, or silence it. */
export type Feedback = 'focus' | 'down' | 'select' | 'launch' | 'back'
export type Cue = false | {
  notes: readonly number[]     // MIDI pitches
  wave?: 'sine' | 'triangle'
  step?: number               // seconds between notes
  decay?: number
  bend?: number               // semitones of pitch travel during the attack
  level?: number
} | { sample: string; level?: number }
export type ButtonSounds = Partial<Record<Feedback,Cue>>
/** Moments in a round that the TV can underline with a sound. */
export type RoundEffect = 'start'|'sent'|'allIn'|'reveal'|'card'|'page'|'encore'|'voted'|'caught'|'escaped'|'win'|'tie'|'final'
  |'tick'|'hurry'|'doubleTick'|'timeout'|'extended'
export type RoundSounds = Partial<Record<RoundEffect,Cue>>
