import type { Track } from '../../../core/audio'
import { gamePath } from '../../../core/game'
import { game } from '../game'

const folder = gamePath(game.id)+'/audio/'
const bass = { id:'strings', path:folder+'contrabass', notes:['C2','E2','E3','A2'], volume:-10, release:.12 }
const trumpet = { id:'horn', path:folder+'trumpet', notes:['C4','G4','D5','A5','F5'], volume:-15, release:.11 }
const sax = { id:'reed', path:folder+'saxophone', notes:['E4','E5','G4'], volume:-14, release:.15 }
const piano = { id:'piano', path:'src/audio/piano', notes:['C4','G4','C5','G5'], volume:-7, release:.22 }
const guitar = { id:'guitar', path:'src/audio/guitar-electric', notes:['C4','C5','A4'], volume:-12, release:.24 }

// Four walking quarters, a rootless piano voicing and eight swung melody slots.
// Zero leaves space for the rhythm section. The bridge visits the relative major.
type Bar = [walk:number[], keys:number[], line:number[]]
const chart: Bar[] = [
  [[38,41,45,44],[53,59,64],[ 0,69,72,73,74, 0,77,76]], // Dm6/9
  [[43,46,50,49],[53,58,62],[74, 0, 0,70,69,67, 0, 0]], // Gm7
  [[40,43,46,44],[55,58,62],[ 0,67,70,74,76, 0,74,70]], // Em7b5
  [[45,43,40,39],[55,58,61],[73, 0, 0, 0, 0,69,72,73]], // A7b9
  [[38,41,45,48],[53,59,64],[74, 0,77,76,74, 0, 0,69]],
  [[46,45,41,39],[56,60,62],[70, 0,74,77,80, 0,77,74]], // Bb9
  [[40,43,46,44],[55,58,62],[76, 0,74,70,67, 0, 0, 0]],
  [[45,40,37,42],[55,58,61],[69,70,73,76, 0, 0, 0, 0]],
  [[43,46,50,49],[53,57,58],[ 0,74,77, 0,81, 0,79,77]], // Gm9
  [[48,46,43,42],[52,58,62],[76, 0, 0,72,74, 0, 0, 0]], // C9
  [[41,45,48,49],[52,57,60],[ 0,69,72,76,79, 0,76,72]], // Fmaj7
  [[50,48,45,44],[54,60,64],[78, 0, 0, 0, 0,74,76,78]], // D9
  [[43,46,50,47],[53,57,62],[79, 0,77,74,70, 0, 0,67]],
  [[40,43,46,44],[55,58,62],[70,74,76, 0, 0,74,70,67]],
  [[45,43,40,37],[55,58,61],[69, 0,73,76,82,81,79,73]],
  [[38,45,41,37],[53,59,64],[74, 0, 0, 0, 0, 0, 0, 0]]
]

// Keep the electric piano free for short cues, independent of the chart's beat.
const cue: NonNullable<Track['event']> = ({note, caught}, t, event) => {
  const phrase = {
    join:[69,74,77], write:[76,73,69], ready:[79,81],
    vote:[62,65,68,71], lobby:[69,72,73,74],
    result:caught ? [62,66,69,74,78,81] : [77,76,73,70,69,62]
  }[event]
  const spacing = event === 'result' ? .115 : .075
  phrase.forEach((n,i) => {
    const last = i === phrase.length-1
    note('ep',n,t+i*spacing,last ? .28 : spacing*.85,event === 'ready' ? .31 : .52)
    if (event === 'result') note('vibes',n+12,t+i*spacing,last ? .35 : .08,.39)
  })
}

function score(join: boolean): Track {
  return {
    name:join ? 'Whisker Club' : 'Velvet Paw',
    bpm:join ? 94 : 108, group:game.id,
    instruments:[bass,trumpet,sax,piano,guitar],
    intro(band,t) {
      cue(band,t,'lobby')
      band.fx('paper',t,.27,.23)
    },
    event:cue,
    play({step,beat,cycle,note,brush,drum,pick,phase,progress,variant,caught},t) {
      const bar = Math.floor(step/4), j = step%4
      if (step%32 === 0) Object.assign(cycle,{air:pick([1,3,5]),turn:pick([0,1,2])})
      const writing = join && phase === 'write'
      const voting = join && phase === 'vote'
      const result = join && phase === 'result'
      const build = voting && progress > .55
      const off = t+beat*.655
      // Voting circles a minor ii-V. A successful accusation opens into F major.
      const index = voting ? 2+bar%2 : result ? (caught ? 8 : 12)+bar%4 : bar%chart.length
      const [walk,keys,line] = chart[index]
      const backbeat = j%2 === 1
      const quiet = writing || (voting && !build)
      if (!quiet || !backbeat) note('strings',walk[j],t,beat*(quiet ? .93 : .68),backbeat ? .43 : .62)
      if (!writing && !backbeat) drum(t,build ? .29 : .16)
      if (backbeat) brush(t,quiet ? .11 : .24)
      if (!writing && (backbeat || build)) note('tick',84,off,.04,build ? .32 : .18)

      if (j === 0 || (!quiet && j === 2)) {
        const start = j === 0 && bar%2 === 0 ? t : off
        keys.forEach(n => note('piano',n,start,beat*(quiet ? .75 : .36),quiet ? .21 : .29))
      }
      if (writing) {
        // Different handwriting for each test, keeping spoken prompts intelligible.
        if (j === 3 || (j === 1 && progress > .72)) {
          const n = keys[(bar+cycle.turn+j)%3]+12
          note(variant === 'drawing' ? 'guitar' : 'vibes',n,off,.16,.26)
          if (variant === 'text') note('tick',90,t,.04,.16)
          if (variant === 'meter') note('tick',84,t,.04,.21)
          if (variant === 'snack') note('guitar',n-12,t,.13,.24)
        }
        return
      }
      if (backbeat && (!quiet || j === 3)) {
        for (const n of keys.slice(1)) note('guitar',n+12,t,beat*.21,j === 1 ? .31 : .24)
      }
      if (voting) {
        if (build || j === 3) {
          const n = keys[j%3]+12
          note('reed',n,off,beat*.26,.24+.18*progress)
          if (progress > .8) note('horn',n+12,t,beat*.29,.34)
        }
        return
      }
      // Trade two-bar phrases. Let a piano answer replace an occasional solo bar.
      const reed = (Math.floor(bar/2)%2 === 0) === join
      const rest = !result && bar%8 === cycle.air
      if (rest || (index === 15 && j > 0)) {
        if (backbeat) note('piano',keys[(cycle.turn+j)%3]+12,off,beat*.27,.37)
        return
      }
      const lead = reed ? 'reed' : 'horn'
      const down = line[j*2], up = line[j*2+1]
      const level = join ? .42 : .55
      if (down) note(lead,down,t,beat*(up ? .48 : .85),level)
      if (up) note(lead,up,off,beat*.28,level*.85)
      if (!down && !up && (!join || result)) {
        note(reed ? 'horn' : 'reed',keys[cycle.turn]+12,off,beat*.26,.33)
      }
    }
  }
}

export const title = score(false)
export const lobby = score(true)
export const music = [title,lobby]
