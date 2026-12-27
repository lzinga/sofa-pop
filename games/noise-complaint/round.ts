import { favourite } from '../../core/steps/favourite'
import { defineRound } from '../../core/steps/step'
import { voteStep } from '../../core/steps/vote'
import { cast } from './game.json'
import { dealPalette, deck, scenes } from './sounds'
import { storyStep } from './story'

const story=storyStep(45)
const vote=voteStep({seconds:25,letters:false})

const dealScene=deck(scenes,4)
// Each round of a match judges the prompt another way. It only changes the vote, never what counts as a story.
export const twists=[
  {brief:'🎛️ Fresh noises! Make the whole room laugh.', coach:'Tap a beat, then a sound',
    question:'Funniest take on', suspense:'And the loudest laugh goes to…'},
  {brief:'🎁 New twist: give your story a surprise ending!', coach:'Give it a surprise ending',
    question:'Best surprise ending for', suspense:'Nobody saw this coming…'},
  {brief:'🎭 New twist: make it as dramatic as you can!', coach:'Make it as dramatic as you can',
    question:'Most dramatic take on', suspense:'Somebody hold my popcorn…'},
  {brief:'🏆 Last one! No twist. Just nail that prompt!', coach:'Nail that prompt',
    question:'Who totally nailed', suspense:'The complaints are in, and they blame…'},
]

export const round=defineRound({
  steps:{story,vote},
  timeoutMessage:'Time’s up! Your story went on air.',
  deal({players,turn}) {
    const scene=dealScene(), twist=twists[(turn-1)%twists.length]
    const pads=new Map(players.map(seat=>[seat,dealPalette().map(sound=>sound.id)]))
    const told=story.ask(seat=>({scene,pads:pads.get(seat)!}),{
      label:'Create',aloud:scene,
      coach:twist.coach+'   •   Three different sounds   •   Your mix sends at zero',
      aside:late=>late?'Still making a racket: '+late+'. The neighbours can wait.':'No peeking at other phones!'
    })
    const question=twist.question+' “'+scene+'”?'
    const best=favourite(told,vote,question,{
      // The prompt has the TV to itself until voting opens. Then the question repeats it.
      title:'🎧 Ears open!',coach:scene,
      cards:{from:told,question,playing:'Now playing:'},
      detail:(seat,r)=>cast[r.seated.find(p=>p.number===seat)!.i].name
    })
    return {
      title:scene,
      brief:turn>1?[twist.brief,'🎛️ Pick three different sounds from your new pads.','📺 Only the TV plays your story!']:[
        '🎛️ Tap a beat, then a sound. Use three different sounds.',
        '🎧 Everyone has eight different sounds to play with.',
        '📺 Pick by name. Hear the sounds together on TV!'],
      recap:['🎛️ Tap a beat, then a sound. Pick three different sounds.'],
      play:[told,best.vote],
      ...best.rules,
      suspense:twist.suspense,
      // After a long show at a big table, nobody needs another one.
      encore:players.length<=6,
      footnote:'“'+scene+'” in three sounds!'
    }
  }
})
