import * as draw from './draw'
import * as pantry from './pantry'
import type { RoundDefinition } from '../../core/round'
import { challenges, deck, type Variant } from './prompts'
import { graphemes, playerName } from '../../core/net/room'

// What the TV says for each activity. Phones only ever get the question.
const words:Record<Variant,{brief:string[]; coach:string; deal:number; patience:number}> = {
  text:{brief:['🎟️ Your phone has a secret question.','😼 One cat got a slightly different one. Even they don’t know!','🤫 Type a short answer. No peeking, no blabbing!'],
    coach:'Answer your secret question. Short and sweet: 24 letters at most.',deal:2,patience:60},
  drawing:{brief:['✏️ Same trick, now with pictures.','😼 One cat has a different question. Draw your answer!','🎨 Artists welcome. Stick cats also welcome.'],
    coach:'Draw your secret answer. No words!',deal:2,patience:120},
  snack:{brief:['🥓 Same trick, now with snacks.','😼 One cat has a different question. Pick two snacks that fit yours!'],
    coach:'Pick the two snacks that fit your secret question.',deal:1.5,patience:45},
  meter:{brief:['🌡️ Same trick, now with numbers.','😼 One cat has a different question. Slide to your answer!','🙀 0 means not at all. 10 means maximum!'],
    coach:'0 = not at all   •   10 = maximum',deal:1.5,patience:45},
}
// One shuffled deck per activity, so a rematch keeps going instead of repeating questions.
const decks=challenges.map(c=>deck(c.questions))

export const round: RoundDefinition = {
  // Two cats would know at once who is odd.
  fewest:3,
  redeal:'🔄 The kitchen mixed up the orders. New secret questions for everybody!',
  create(players,n) {
    const turn=(n-1)%challenges.length
    const {variant,title}=challenges[turn]
    const pair=[...decks[turn]()]
    // Either side can be the odd question, so knowing a pair never gives it away.
    if(Math.random()<.5) pair.reverse()
    const odd=players[Math.floor(Math.random()*players.length)]
    return { title, variant, odd, oddLabel:'Copycat',
      prompt:seat=>pair[Number(seat===odd)],
      brief:n>challenges.length?['😼 New secret questions. One cat got a different one!',words[variant].coach]:words[variant].brief,
      recap:['😼 Everybody types a short answer. Even the odd cat doesn’t know who they are!'],
      coach:words[variant].coach,
      // Seeing the real question is how the odd cat finds out, so everybody hears how to play it.
      voteCoach:'Talk it over, then vote on your phone! Different question? Bluff!',
      ballot:'Who’s the copycat?',
      nudge:names=>'Still cooking: '+names+'. No rush, but the soup is getting cold.',
      nudgeAfter:words[variant].patience,
      deal:words[variant].deal,
      // Two lines each, so nothing jumps. round.css shrinks the first one.
      tease:'Here come the clues…\nWhat on earth was the question?',
      question:'Most cats were asked:\n'+pair[0],
      // Never before the vote. Until then the question is still a secret.
      aloud:{vote:pair[0]},
      reveal:'Most cats were asked: “'+pair[0]+'”\nThe copycat was asked: “'+pair[1]+'”',
      outcome:(name,caught,votes,cats)=>name+(
        caught ? cats>4 && votes===cats-1 ? ' was caught! Every single cat smelled the tuna!' : ' was caught! One dinner per cat.' :
        votes ? ' fooled the room and got a second dinner!' : ' fooled every single cat! Second dinner and dessert!') }
  },
  compose(root,prompt,submit,variant) {
    const question=document.createElement('h2')
    question.textContent=prompt
    root.append(question)
    if(variant==='drawing') return draw.compose(root,submit)
    if(variant==='snack' || variant==='meter') return pantry.compose(root,submit,variant)
    const form=document.createElement('form')
    const field=document.createElement('input')
    field.placeholder='Your answer'
    field.setAttribute('aria-label','Your answer')
    field.required=true
    field.maxLength=96
    field.autocomplete='off'
    field.enterKeyHint='send'
    // Only shows up when space is running out, like the count under a text message.
    const room=document.createElement('output')
    const send=document.createElement('button')
    send.textContent='Send answer'
    form.append(field,room,send)
    form.onsubmit=e=>{
      e.preventDefault()
      const answer=playerName(field.value)
      if (answer) submit(answer)
      else {
        field.setCustomValidity(field.value.trim() ? 'No web addresses, please.' : 'Type an answer first.')
        field.reportValidity()
      }
    }
    field.oninput=()=>{
      field.setCustomValidity('')
      const left=24-graphemes(field.value.trim()).length
      room.value=left>8 ? '' : left<0 ? -left+' too many' : left+' left'
      room.classList.toggle('over',left<0)
      send.disabled=left<0
    }
    root.append(form)
  },
  valid(entry,_prompt,variant) {
    if(variant==='drawing') return draw.valid(entry)
    if(variant==='snack' || variant==='meter') return pantry.valid(entry,variant)
    return !!entry && playerName(entry)===entry
  },
  card(root,entry,_volume,variant) {
    if(variant==='drawing') return draw.card(root,entry)
    if(variant==='snack' || variant==='meter') return pantry.card(root,entry,variant)
    root.className='said'
    root.textContent='“'+entry+'”'
  }
}
