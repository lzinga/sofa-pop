import * as draw from '../../core/steps/draw'
import * as pantry from './pantry'
import type { RoundDefinition } from '../../core/round'
import { challenges, deck, type Variant } from './prompts'
import { graphemes, playerName } from '../../core/net/room'

// What the TV says for each activity. Phones show each player their own role and question.
const words:Record<Variant,{brief:string[]; coach:string; deal:number; patience:number}> = {
  text:{brief:['🎟️ Check your role and question on your phone.','😼 One cat gets a different question. Try to blend in!','🤫 Type a short answer. No peeking, no blabbing!'],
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
  timeoutMessage:'Time’s up! Auto entry. The cat walked on the keyboard.',
  timeout(_prompt,variant){
    const random=(n:number)=>Math.floor(Math.random()*n)
    if(variant==='meter')return String(random(11))
    if(variant==='snack'){
      const first=random(8)
      return [first,(first+1+random(7))%8].sort().join('')
    }
    if(variant==='drawing'){
      const ink=random(5)
      const cat=[[ink,60,76,56,24,96,49,144,49,184,24,180,76,176,109,143,133,97,133,64,109,60,76],
        [ink,92,78,93,78],[ink,148,78,149,78],[ink,110,96,120,104,130,96,110,96],
        [ink,80,99,24,88],[ink,80,106,24,117],[ink,160,99,216,88],[ink,160,106,216,117]]
      const fish=[[ink,24,45,79,80,24,115,24,45],[ink,79,80,115,45,164,42,215,80,164,118,115,115,79,80],
        [ink,171,66,173,66],[ink,142,45,134,21,111,48],[ink,147,65,140,83,147,99]]
      return JSON.stringify(random(2)?cat:fish)
    }
    const answers=['Emergency tuna','The forbidden ham','A very guilty paw','One suspicious sock','A midnight zoomie','Two dinners, please']
    return answers[random(answers.length)]
  },
  redeal:'🔄 The kitchen mixed up the orders. New secret questions for everybody!',
  create(players,n) {
    const turn=(n-1)%challenges.length
    const {variant,title}=challenges[turn]
    const pair=[...decks[turn]()]
    // Either side can be the odd question, so knowing a pair never gives it away.
    if(Math.random()<.5) pair.reverse()
    const odd=players[Math.floor(Math.random()*players.length)]
    return { title, variant, seconds:{text:30,drawing:60,snack:20,meter:15}[variant], odd, oddLabel:'Copycat',
      score(seat,round){
        if(seat===odd)return round.caught?0:3
        return round.votes.get(seat)===odd?2:0
      },
      role:seat=>seat===odd?'You’re the copycat':'You’re a regular cat',
      prompt:seat=>pair[Number(seat===odd)],
      brief:n>challenges.length?['😼 New secret questions. One cat got a different one!',words[variant].coach]:words[variant].brief,
      recap:['😼 Check your role, then type a short answer. Copycat, blend in!'],
      coach:words[variant].coach,
      voteCoach:'Talk it over, then vote on your phone! Copycat, bluff!',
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
  compose(root,prompt,submit,variant,_draft,role) {
    if(role){
      const ticket=document.createElement('strong')
      ticket.dataset.role=''
      ticket.textContent=role
      root.append(ticket)
    }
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
