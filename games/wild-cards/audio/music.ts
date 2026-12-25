import type {Track} from '../../../core/audio'
import {game} from '../game'

// A bright, syncopated revue. Share the pack's samples and vary the arrangement live.
const instruments=[
  {id:'strings',path:'games/copycats/audio/contrabass',notes:['C2','E2','E3','A2'],volume:-9,release:.09},
  {id:'horn',path:'games/copycats/audio/trumpet',notes:['C4','G4','D5','A5','F5'],volume:-17,release:.1},
  {id:'piano',path:'src/audio/piano',notes:['C4','G4','C5','G5'],volume:-10,release:.16},
  {id:'guitar',path:'src/audio/guitar-electric',notes:['C4','C5','A4'],volume:-15,release:.08}
]
// Bass, piano shell, horn call or vibraphone response in eighth notes. Zero is a rest.
type Bar=[number[],number[],number[]]
const chart:Bar[]=[
  [[41,48,50,52],[57,62,64],[0,72,69,0,65,67,69,0]],
  [[43,50,48,40],[58,62,65],[70,0,0,74,72,0,67,0]],
  [[41,45,48,52],[57,60,64],[0,69,72,77,0,76,72,0]],
  [[38,45,44,42],[54,60,64],[74,0,69,0,0,66,67,69]],
  [[43,46,50,52],[58,62,65],[0,70,0,74,77,0,74,0]],
  [[48,43,46,40],[58,62,64],[76,0,72,0,67,0,64,0]],
  [[41,48,45,50],[57,60,62],[65,0,69,72,0,74,72,0]],
  [[43,46,48,40],[58,62,64],[0,0,0,67,0,64,0,60]]
]

function theme(title:boolean):Track{
  return {
    name:title?'Aces Up!':'Double Take',group:game.id,bpm:title?124:108,instruments,
    intro({note},t){
      for(const [i,p] of [60,65,69,74].entries())note('piano',p,t+i*.07,.22,.42)
    },
    event({note,brush},t,event){
      if(event==='join')return // Each portrait already has a signature sound.
      if(event==='write'){brush(t,.21);return}
      const riff={ready:[69,72,77],vote:[72,67],result:[65,69,72,81],lobby:[72,69,65]}[event]
      riff.forEach((pitch,i)=>note(event==='result'?'horn':'vibes',pitch,t+i*.085,.16,.36))
    },
    play({step,beat,note,drum,brush,phase,variant,progress},t){
      const b=step%4, bar=Math.floor(step/4)%8
      const [bass,keys,lead]=chart[bar]
      const write=phase==='write', vote=phase==='vote'
      const upbeat=t+beat*.58
      const lift=title || phase==='result' || variant==='final' && vote
      if(!write || b%2===0)note('strings',bass[b],t,beat*.54,write?.38:.58)
      if(b%2===0)drum(t,write?.15:.32)
      else brush(t,write?.09:.23)
      if(b===1 || b===3 && (!write || progress>=.5)){
        for(const pitch of keys)note('piano',pitch,t,beat*.29,write?.21:.34)
      }
      if(lift || vote || write && progress>=.75){
        note('guitar',keys[(b+bar)%3]+12,upbeat,.08,.27)
      }
      if(write || vote){
        // More rhythmic detail as answers arrive. Keep the countdown clear.
        if(progress>.5 && b%2===0)brush(upbeat,.12)
        if(vote && variant==='flip' && b===0)note('vibes',keys[1]+12,t,.23,.28)
        return
      }
      for(const off of [0,1]){
        const pitch=lead[2*b+off]
        if(!pitch || !lift && bar%2===1 && off)continue
        note(lift && bar%2===0?'horn':'vibes',pitch,off?upbeat:t,beat*.36,lift?.46:.3)
      }
    }
  }
}
export const title=theme(true)
export const table=theme(false)
export const music=[title,table]
