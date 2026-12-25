import type { Track } from '../../../core/audio'
import { gamePath } from '../../../core/game'
import { game } from '../game'

// The Copycats band is moonlighting at the newspaper, so no extra samples are needed.
const band = gamePath('copycats')+'/audio/'
const instruments = [
  { id:'strings', path:band+'contrabass', notes:['C2','E2','E3','A2'], volume:-9, release:.1 },
  { id:'horn', path:band+'trumpet', notes:['C4','G4','D5','A5','F5'], volume:-15, release:.09 },
  { id:'reed', path:band+'saxophone', notes:['E4','E5','G4'], volume:-14, release:.1 },
  { id:'piano', path:'src/audio/piano', notes:['C4','G4','C5','G5'], volume:-8, release:.18 },
  { id:'guitar', path:'src/audio/guitar-electric', notes:['C4','C5','A4'], volume:-14, release:.12 },
]

// A twelve-bar jump blues in F. Each bar has a walking bass, one chord per half and eight swung slots.
type Bar = [walk:number[], first:number[], second:number[], line:number[]]
const F7=[51,57,62], Bb7=[50,56,60], Bdim=[50,56,59], D7=[54,60,64], Gm7=[53,58,62], C7=[52,58,62]
const chart:Bar[] = [
  [[41,45,48,50],F7,F7,    [72, 0,72,69, 0,72,74, 0]],
  [[46,50,53,50],Bb7,Bb7,  [ 0,74,72, 0,68, 0,65, 0]],
  [[41,45,48,51],F7,F7,    [72, 0,72,69, 0,72,75, 0]],
  [[53,51,48,47],F7,F7,    [ 0, 0, 0, 0, 0,69,70,71]],
  [[46,50,53,55],Bb7,Bb7,  [74, 0,74,70, 0,74,77, 0]],
  [[47,50,53,56],Bdim,Bdim,[ 0,77,74, 0,71, 0,68, 0]],
  [[48,45,41,45],F7,F7,    [72, 0,72,69, 0,72,77, 0]],
  [[38,42,45,44],D7,D7,    [ 0, 0, 0,78,76, 0,74,72]],
  [[43,46,50,49],Gm7,Gm7,  [74, 0,70, 0,67, 0,70,74]],
  [[48,46,43,42],C7,C7,    [76, 0, 0,74, 0,70,67, 0]],
  [[41,45,38,42],F7,D7,    [69, 0,72,77, 0,78, 0, 0]],
  [[43,46,36,40],Gm7,C7,   [ 0, 0, 0, 0, 0,72, 0, 0]],
]
// Results jump between the opening riff and the turnaround for a short shout chorus.
const shout = [0,1,2,3,8,9,10,11]
// Typing rhythms. The desk gets busier as entries arrive.
const typing = [[0,3,5],[1,2,3,6],[0,1,3,4,6],[0,1,2,3,5,6,7]]

const sting:NonNullable<Track['event']> = ({note},t,event) => {
  if (event === 'ready') {
    // Carriage return bell
    note('vibes',96,t,.3,.5)
    note('ep',89,t+.09,.3,.3)
    return
  }
  if (event === 'result') {
    // Extra! Extra! Read all about it!
    ;[[72,0],[77,.12],[72,.36],[77,.48],[77,.72],[79,.84],[81,.96]].forEach(([n,at],i) => {
      const last = i === 6
      note('horn',n,t+at,last ? .55 : .1,.62)
      note('reed',n-(last ? 5 : 8),t+at,last ? .55 : .1,.5)
    })
    return
  }
  const phrase = { join:[72,77,81], write:[77,76,74,72], vote:[62,65,68,71,74], lobby:[72,74,75,76,77] }[event]
  phrase.forEach((n,i) => note(event === 'vote' ? 'piano' : 'ep',n+(event === 'vote' ? 12 : 0),t+i*.08,i === phrase.length-1 ? .3 : .07,.5))
}

function score(join:boolean):Track {
  return {
    name:join ? 'Deadline Hop' : 'Stop the Presses',
    bpm:join ? 142 : 164, group:game.id, instruments,
    intro(beat,t) {
      sting(beat,t,'lobby')
      beat.fx('paper',t,.3,.2)
    },
    event:sting,
    play({step,beat,cycle,note,drum,brush,fx,pick,phase,progress},t) {
      const j = step%4, bar = Math.floor(step/4), off = t+beat*.64
      const writing = join && phase === 'write', voting = join && phase === 'vote', result = join && phase === 'result'
      const type = (slot:number[],level:number) => {
        if (slot.includes(j*2)) fx('key',t,.05,level)
        if (slot.includes(j*2+1)) fx('key',off,.05,level*.8)
      }

      if (voting) {
        // Stop-time suspense in D minor. The bass creeps up while the last votes come in.
        const tense = progress > .5, keys = bar%4 === 3 ? [55,61,64] : [53,59,62]
        if (j === 0 || tense) note('strings',(bar%4 === 3 ? 45 : 38+bar%4)+(j === 2 ? 7 : 0),t,beat*.6,.55)
        if (j === 0) keys.forEach(n => note('piano',n+12,t,.13,.34))
        if (j === 1) keys.forEach(n => note('piano',n+12,off,.1,.25))
        note('tick',j%2 ? 79 : 84,t,.04,.3)
        if (tense) brush(t,.2)
        if (bar%2 && j > 1) note('reed',keys[j-1]+12,off,.12,.22+.16*progress)
        if (progress > .75 && j === 3) note('horn',keys[2]+12,off,.14,.32)
        return
      }

      const pass = Math.floor(bar/chart.length)
      const [walk,first,second,line] = chart[result ? shout[bar%shout.length] : bar%chart.length]
      const keys = j < 2 ? first : second
      if (step%48 === 0) cycle.turn = pick([0,1,2])

      if (writing) {
        // Leave room to think: two-beat bass, soft chops and somebody typing in the corner.
        if (j%2 === 0) note('strings',walk[j],t,beat*.85,.5)
        else {
          brush(t,.13)
          for (const n of keys.slice(1)) note('guitar',n+12,t,.07,.22)
        }
        type(typing[Math.min(3,Math.floor(progress*4))],.1+.05*progress)
        if (bar%4 === 3 && j === 3) note('vibes',89,off,.2,.24)
        if (bar%4 === cycle.turn && j === 2) note('piano',keys[2]+12,off,.12,.24)
        return
      }

      // Four to the bar with a backbeat, and piano comping on the "and" of one and three.
      note('strings',walk[j],t,beat*.72,j%2 ? .5 : .64)
      if (j%2 === 0) drum(t,result ? .36 : .24)
      brush(t,j%2 ? .32 : .12)
      if (j%2) for (const n of keys.slice(1)) note('guitar',n+12,t,.08,.34)
      else keys.forEach(n => note('piano',n+12,off,.12,.28))
      if (bar%4 === 3) type([0,1,2,3],.15)
      if (bar%4 === 3 && j === 2) note('vibes',89,t,.25,.3)

      // Trumpet head, a rolling piano chorus, then the sax. Trumpet and sax shout together on results.
      const chorus = result ? 3 : (pass+(join ? 2 : 0))%3
      const level = join && !result ? .38 : .54
      if (chorus === 1) {
        note('piano',keys[(j+cycle.turn)%3]+24,t,beat*.4,level)
        if (j !== cycle.turn) note('piano',keys[(j+cycle.turn+1)%3]+24,off,beat*.25,level*.75)
        if (j === 3 && bar%2) note('horn',keys[2]+12,off,.1,level*.7)
        return
      }
      const lead = chorus === 2 ? 'reed' : 'horn'
      for (const [n,at,length] of [[line[j*2],t,.5],[line[j*2+1],off,.27]]) {
        if (!n) continue
        note(lead,n,at,beat*length,level)
        // The chord tone nearest a sixth below keeps the section in tune.
        if (chorus === 3) note('reed',keys.map(k => k+12).reduce((a,b) => Math.abs(b-n+8) < Math.abs(a-n+8) ? b : a),at,beat*length,level*.8)
      }
    }
  }
}

export const title = score(false)
export const lobby = score(true)
export const music = [title,lobby]
