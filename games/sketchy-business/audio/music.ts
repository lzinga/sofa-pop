import type { Track } from '../../../core/audio'
import manifest from '../game.json'

// A sneaky walk in G. It shares the recorded instruments of the pack.
const instruments=[
  {id:'strings',path:'games/copycats/audio/contrabass',notes:['C2','E2','E3','A2'],volume:-9,release:.09},
  {id:'piano',path:'src/audio/piano',notes:['C4','G4','C5','G5'],volume:-11,release:.16},
  {id:'guitar',path:'src/audio/guitar-electric',notes:['C4','C5','A4'],volume:-16,release:.08}
]
// Four bass notes, a chord and a phrase in eighth notes per bar. Zero is a rest.
const chart:[number[],number[],number[]][]=[
  [[43,46,47,50],[59,62,65],[0,74,0,71,70,0,67,0]],
  [[43,41,40,38],[59,62,65],[0,0,67,70,71,0,74,0]],
  [[48,51,52,55],[58,60,64],[0,76,0,72,70,0,67,0]],
  [[43,46,47,50],[59,62,65],[71,0,0,0,0,0,62,65]],
  [[45,48,49,52],[60,64,67],[0,72,0,76,0,79,76,0]],
  [[50,48,45,42],[60,62,66],[0,74,72,0,69,0,66,0]],
  [[43,47,48,49],[59,62,65],[67,0,71,0,74,0,77,0]],
  [[50,45,42,38],[60,62,66],[0,0,0,0,0,66,67,0]]
]
function theme(title:boolean):Track {
  return {
    name:title?'Tiptoe Sketch':'Under the Easel',group:manifest.id,bpm:title?118:102,instruments,
    intro({note},t) { for(const [i,n] of [55,59,62,67].entries()) note('piano',n,t+i*.08,.24,.4) },
    event({note,brush},t,event) {
      if(event==='join') return
      if(event==='write') { brush(t,.2); return }
      const riff={ready:[67,71,74],vote:[70,71],result:[62,67,71,79],lobby:[71,67,62]}[event]
      riff.forEach((n,i)=>note('vibes',n,t+i*.09,.18,.36))
    },
    play({step,beat,note,drum,brush,phase,progress},t) {
      const b=step%4, bar=Math.floor(step/4)%8, [bass,keys,lead]=chart[bar]
      const calm=phase==='write', late=t+beat*.6
      if(!calm || b%2===0) note('strings',bass[b],t,beat*.4,calm?.36:.54)
      if(b%2) brush(t,calm?.08:.2)
      else if(!calm) drum(t,.26)
      if(b===1 || b===3 && progress>=.5) for(const n of keys) note('piano',n,late,beat*.2,calm?.18:.3)
      if(calm) return
      if(phase==='vote') {
        if(progress>.5) note('guitar',keys[b%3]+12,late,.08,.22)
        return
      }
      for(const off of [0,1]) if(lead[2*b+off]) note('vibes',lead[2*b+off],off?late:t,beat*.3,title?.4:.28)
    }
  }
}
export const title=theme(true)
export const lobby=theme(false)
export const music=[title,lobby]
