import type { Track } from '../../../core/audio'
import { gamePath } from '../../../core/game'
import { game } from '../game'

const bass = { id:'strings', path:gamePath('copycats')+'/audio/contrabass', notes:['C2','E2','E3','A2'], volume:-8, release:.07 }
const guitar = { id:'guitar', path:'src/audio/guitar-electric', notes:['C4','C5','A4'], volume:-13, release:.06 }
const piano = { id:'piano', path:'src/audio/piano', notes:['C4','G4','C5','G5'], volume:-9, release:.14 }

// Sneaky apartment funk in E dorian. Bars are sixteen swung sixteenths, written as [slot, pitch, slots held].
type Note = [slot:number, pitch:number, held:number]
type Bar = [bass:Note[], chop:number[], tune:Note[]]
const tiptoe:Note[] = [[0,40,2],[3,52,1],[6,50,1],[8,47,1],[10,46,1],[11,45,2],[14,43,1]]
const stairs:Note[] = [[0,45,2],[3,57,1],[6,55,1],[8,52,1],[10,51,1],[11,50,2],[14,42,1]]
const chart:Bar[] = [
  [tiptoe,[62,66,67],[[0,71,1],[3,70,1],[4,69,1],[7,67,1],[10,64,3]]],                         // Em9
  [stairs,[61,66,67],[[2,61,1],[3,64,1],[6,67,2],[8,66,1],[11,64,3]]],                         // A13
  [tiptoe,[62,66,67],[[0,71,1],[3,70,1],[4,69,1],[7,67,1],[10,64,1],[12,67,1],[14,69,2]]],
  [stairs,[61,66,67],[[0,73,3],[4,73,1],[6,71,1],[8,67,4]]],
  [[[0,36,2],[3,48,1],[6,46,1],[8,43,2],[11,40,1],[12,41,1],[14,42,1]],[58,62,64],             // C9
    [[0,70,2],[3,72,1],[4,74,2],[7,76,2],[10,74,1],[12,70,3]]],
  [[[0,47,2],[3,47,1],[6,45,1],[8,42,2],[11,39,1],[12,41,1],[14,42,1]],[57,63,74],             // B7#9
    [[0,69,2],[3,71,1],[4,75,2],[7,78,2],[10,75,1],[12,74,1],[14,75,2]]],
  [tiptoe,[62,66,67],[[0,76,4],[6,74,1],[8,71,1],[10,70,1],[11,69,1],[12,67,1],[14,64,2]]],
  [[[10,47,1],[12,40,3]],[],[]],                                                               // someone is at the door
]
// "Shave and a haircut" on the wall. The bass answers "two bits".
const knocks = [0,2,3,4,6]

const sting:NonNullable<Track['event']> = ({note,fx},t,event) => {
  const knock = (at:number,level=.4) => { fx('key',t+at,.07,level); note('piano',40,t+at,.06,level) }
  if (event === 'write') { [0,.16,.32].forEach(at => knock(at)); return }
  if (event === 'vote') { [64,65,66,67].forEach((n,i) => note('guitar',n,t+i*.13,.07,.36)); return }
  if (event === 'result') {
    // The landlord has been. Three stabs and a big, slightly wrong chord.
    ;[[0,.1],[.2,.1],[.5,.55]].forEach(([at,held],i) => {
      for (const n of i < 2 ? [62,66,67,71] : [64,68,74,79]) note('guitar',n,t+at,held,.6)
      note('strings',i < 2 ? 47 : 40,t+at,held,.75)
    })
    return
  }
  const phrase = { join:[64,71,70], ready:[83,79], lobby:[71,70,69,67,64] }[event]
  // Everyone has sent one in: ding dong.
  phrase.forEach((n,i) => note(event === 'ready' ? 'vibes' : 'ep',n,t+i*(event === 'ready' ? .3 : .09),event === 'ready' ? .4 : .1,.5))
}

function score(join:boolean):Track {
  return {
    name:join ? 'Thin Walls' : 'Tiptoe Tenants',
    bpm:join ? 88 : 96, group:game.id, instruments:[bass,guitar,piano],
    intro(band,t) { [0,.13,.26].forEach(at => band.fx('key',t+at,.07,.3)) },
    event:sting,
    play({step,beat,cycle,note,drum,brush,pick,phase,progress},t) {
      const j = step%4, bar = Math.floor(step/4)
      const at = (k:number) => t+beat*[0,.29,.5,.79][k]
      const held = beat/4

      // Players are composing or listening to stories, so the room goes nearly silent.
      if (join && phase === 'write') {
        if (j === 0 && bar%2 === 0) note('strings',bar%4 ? 45 : 40,t,beat*.5,.42)
        if (j === 3 && bar%2 === 1) { brush(t,.12); note('guitar',[62,61,64,66][Math.floor(bar/2)%4],at(2),.09,.2) }
        return
      }
      if (join && phase === 'vote') {
        if (j === 0 && bar%2 === 0) note('strings',40,t,beat*.4,.4)
        if (j === 2 && bar%2 === 1) note('strings',progress > .6 ? 46 : 47,t,beat*.3,.32)
        if (j%2 && progress > .6) note('tick',76,t,.03,.18)
        return
      }

      const result = join && phase === 'result'
      const [low,chop,tune] = chart[bar%chart.length]
      const pass = Math.floor(bar/chart.length)
      if (step%32 === 0) cycle.air = pick([1,2,3])
      const now = (notes:Note[],play:(n:Note,time:number) => void) => {
        for (const n of notes) if (n[0] >> 2 === j) play(n,at(n[0]%4))
      }

      now(low,([slot,n,length],time) => note('strings',n,time,held*length*.8,slot ? .52 : .68))
      if (!chop.length) {
        for (const slot of knocks) if (slot >> 2 === j) { drum(at(slot%4),.5); note('piano',40,at(slot%4),.05,.4) }
        return
      }
      // A dry pocket: kick on one and a pushed three, finger snaps on two and four.
      if (j === 0) drum(t,.42)
      if (j === 2) drum(at(1),.32)
      if (j%2) brush(t,result ? .4 : .3)
      if (!join || result) for (const k of [0,2]) note('tick',88,at(k),.025,k ? .2 : .12)
      // Muted chops land between the snaps, with one bar in four left empty.
      if (bar%4 !== cycle.air) {
        if (j === 1) for (const n of chop) note('guitar',n,at(2),.05,.36)
        if (j === 3) for (const n of chop) { note('guitar',n,at(1),.04,.24); if (bar%2) note('guitar',n,at(3),.05,.34) }
      }
      // Tune, answer, then a pass of only the band. The lobby leaves more air than the title.
      const turn = result ? 0 : pass%(join ? 2 : 3)
      if (join && turn === 1 || turn === 2) {
        if (j === 3 && bar%2) note('vibes',chop[1]+12,at(2),.12,.3)
        return
      }
      now(tune,([,n,length],time) => {
        note(turn === 1 ? 'piano' : 'ep',n,time,held*length*.7,join && !result ? .42 : .56)
        if (result || turn === 1) note('vibes',n+12,time,held*length*.5,.28)
      })
    }
  }
}

export const title = score(false)
export const lobby = score(true)
export const music = [title,lobby]
