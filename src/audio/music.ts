import type { Track } from '../../core/audio'

export const shelfMusic: Track = {
  name: 'Save Me a Seat', group: 'shelf', bpm: 108,
  instruments: [
    {id:'piano',path:'src/audio/piano',notes:['C4','G4','C5','G5'],volume:-7,release:.22},
    {id:'guitar',path:'src/audio/guitar-electric',notes:['C4','C5','A4'],volume:-12,release:.24},
  ],
  intro({note},t) {
    ;[67,69,72,76].forEach((n,i) => note('guitar',n,t+i*.105,.17,.73))
  },
  play({step,beat,cycle,pick,note,drum,brush,fx},t) {
    const b = Math.floor(step / 4),
      j = step % 4,
      bar = b % 8,
      pass = Math.floor(b / 8)
    const chords = [
      [36, 52, 55, 59, 62],
      [35, 50, 55, 59, 62],
      [33, 48, 52, 55, 59],
      [31, 47, 52, 55, 59],
      [29, 48, 52, 57, 60],
      [33, 48, 52, 55, 60],
      [38, 53, 57, 60, 64],
      [31, 50, 53, 57, 59],
    ]
    const [r, ...keys] = chords[bar],
      off = t + beat * 0.55
    if (step % 32 === 0) Object.assign(cycle,{air:pick([2,3,5]),turn:pick([0,1,2])})
    const drop = pass % 3 === 2 && bar < 4
    if (!j || j === 2) note('bass', r + (j ? 7 : 0), j ? off : t, 0.34, 0.82)
    if (!drop) {
      if (!j || j === 2) drum(t, 0.57)
      if (j % 2) {
        brush(t, 0.55)
        fx('key', t + 0.014, 0.08, 0.11)
      }
      if (j !== 3) brush(off, 0.14)
    }
    if (j === 0 || j === 3)
      keys.forEach((n, i) => note('ep', n, (j ? t : off) + 0.012 * i, j ? 0.15 : 0.44, 0.42))
    if (j === 1 || j === 3) note('guitar', keys[(bar + j) % 4] + 12, off, 0.16, 0.53)
    const tune = [
      [67, 69, 72, 76],
      [74, 0, 71, 67],
      [69, 72, 76, 79],
      [76, 0, 71, 0],
      [69, 72, 76, 79],
      [81, 79, 76, 72],
      [74, 77, 76, 72],
      [71, 0, 69, 67],
    ]
    const n = pass % 2 && bar > 3 ? keys[(j + cycle.turn) % 4] + 12 : tune[bar][j]
    if (n && bar !== cycle.air)
      note(drop ? 'vibes' : 'piano', n, j === 1 ? off : t, j === 3 ? 0.41 : 0.23, 0.76)
    if (bar === 7 && j === 3) note('vibes', 74, off, 0.2, 0.48)
  }
}
