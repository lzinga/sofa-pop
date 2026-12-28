import { cast } from './game.json'
import { meterStep, snackStep } from './pantry'
import { challenges, type Variant } from './prompts'
import { drawStep } from '../../core/steps/draw'
import { defineRound } from '../../core/steps/step'
import { textStep } from '../../core/steps/text'
import { unseen } from '../../core/unseen'
import { voteStep } from '../../core/steps/vote'
import type { StepRound } from '../../core/StepRound'

const random=(n:number)=>Math.floor(Math.random()*n)
const steps={
  text:{
    ...textStep({seconds:30,limit:24,button:'Send answer',timeout(){
      const answers=['Emergency tuna','The forbidden ham','A very guilty paw','One suspicious sock','A midnight zoomie','Two dinners, please']
      return answers[random(answers.length)]
    }}),
    card(root:HTMLElement,answer:string){
      root.className='said'
      root.textContent='“'+answer+'”'
    }
  },
  drawing:drawStep({seconds:60,timeout(){
    const ink=random(5)
    const cat=[[ink,60,76,56,24,96,49,144,49,184,24,180,76,176,109,143,133,97,133,64,109,60,76],
      [ink,92,78,93,78],[ink,148,78,149,78],[ink,110,96,120,104,130,96,110,96],
      [ink,80,99,24,88],[ink,80,106,24,117],[ink,160,99,216,88],[ink,160,106,216,117]]
    const fish=[[ink,24,45,79,80,24,115,24,45],[ink,79,80,115,45,164,42,215,80,164,118,115,115,79,80],
      [ink,171,66,173,66],[ink,142,45,134,21,111,48],[ink,147,65,140,83,147,99]]
    return JSON.stringify(random(2)?cat:fish)
  }}),
  snack:snackStep(20),
  meter:meterStep(15),
  // The buttons say who is who, so they need no letters.
  vote:voteStep({seconds:25,letters:false})
}

// What the TV says for each activity. Phones show each player their own role and question.
const words:Record<Variant,{brief:string[]; coach:string; deal:number}> = {
  text:{brief:['🎟️ Check your role and question on your phone.','😼 One cat gets a different question. Try to blend in!','🤫 Type a short answer. No peeking, no blabbing!'],
    coach:'Answer your secret question. Short and sweet: 24 letters at most.',deal:2},
  drawing:{brief:['✏️ Same trick, now with pictures.','😼 One cat has a different question. Draw your answer!','🎨 Artists welcome. Stick cats also welcome.'],
    coach:'Draw your secret answer. No words!',deal:2},
  snack:{brief:['🥓 Same trick, now with snacks.','😼 One cat has a different question. Pick two snacks that fit yours!'],
    coach:'Pick the two snacks that fit your secret question.',deal:1.5},
  meter:{brief:['🌡️ Same trick, now with numbers.','😼 One cat has a different question. Slide to your answer!','🙀 0 means not at all. 10 means maximum!'],
    coach:'0 = not at all   •   10 = maximum',deal:1.5},
}
// One deck per activity. The TV remembers what it asked, also on another night.
const decks=challenges.map(c=>unseen('copycats.'+c.variant,c.questions,pair=>pair.join('/')))

export const round=defineRound({
  steps,
  // Two cats would know at once who is odd.
  fewest:3,
  timeoutMessage:'Time’s up! Auto entry. The cat walked on the keyboard.',
  redeal:'🔄 The kitchen mixed up the orders. New secret questions for everybody!',
  deal({players,turn}) {
    const activity=(turn-1)%challenges.length
    const {variant,title}=challenges[activity], {brief,coach,deal}=words[variant]
    const pair=[...decks[activity]()]
    // Either side can be the odd question, so knowing a pair never gives it away.
    if(Math.random()<.5) pair.reverse()
    const [common,different]=pair
    const odd=players[random(players.length)]

    const clue=steps[variant].ask(seat=>({
      question:seat===odd?different:common,
      note:seat===odd?'You’re the copycat':'You’re a regular cat'
    }),{
      label:'Create',coach,
      aside:late=>late?'Still cooking: '+late+'. No rush, but the soup is getting cold.':'No peeking at other phones!'
    })
    const vote=steps.vote.ask((seat,r)=>({
      question:'Who’s the copycat?',
      entries:r.order.filter(n=>n!==seat && r.answers(clue).has(n)).map(n=>
        ({seat:n,label:r.name(n),detail:cast[r.seated.find(p=>p.number===n)!.i].name}))
    }),{
      label:'Vote',
      // Somebody who comes back without an answer may still point a paw.
      who:r=>r.seated.map(p=>p.number),
      // Two lines each, so nothing jumps. round/clues.scss shrinks the first one.
      title:'Here come the clues…\nWhat on earth was the question?',
      cards:{from:clue,every:deal,question:'Most cats were asked:\n'+common},
      // Never before the vote. Until then the question is still a secret.
      aloud:common,
      aside:late=>late?'Still choosing: '+late+'. Take your time!':'Talk it over, then vote on your phone! Copycat, bluff!'
    })

    const count=(r:StepRound,seat:number)=>[...r.answers(vote).values()].filter(n=>n===seat).length
    // A tie is an escape.
    const caught=(r:StepRound)=>r.answers(vote).size?r.mostVoted(vote)===odd:undefined
    /** How the vote went for the copycat. The headline and the announcer both follow it. */
    function ending(r:StepRound) {
      const votes=r.answers(vote), others=votes.size-Number(votes.has(odd)), found=count(r,odd)
      if(!votes.size) return
      if(caught(r)) return others>=4 && found===others?'clean-sweep':'caught'
      if(!found) return 'nobody-spotted'
      return found===Math.max(...r.order.map(n=>count(r,n)))?'tie':'escaped'
    }

    return {
      title,variant,
      brief:turn>challenges.length?['😼 New secret questions. One cat got a different one!',coach]:brief,
      recap:['😼 Check your role, then type a short answer. Copycat, blend in!'],
      play:[clue,vote],
      gallery:clue,
      hidden:{seat:odd,caught},
      ending,
      footnote:'Most cats were asked: “'+common+'”\nThe copycat was asked: “'+different+'”',
      score(seat,r) {
        const found=caught(r)
        if(found===undefined) return 0
        if(seat===odd) return found?0:3
        return r.answers(vote).get(seat)===odd?2:0
      },
      tally(seat,r) {
        const votes=count(r,seat)
        return (r.standIn(clue,seat)?'Auto • ':'')+(seat===odd?'Copycat • ':'')+votes+(votes===1?' vote':' votes')
      },
      result(r) {
        const how=ending(r)
        return !how?'No votes this round. No points awarded.':r.name(odd)+{
          'clean-sweep':' was caught! Every single cat smelled the tuna!',
          caught:' was caught! One dinner per cat.',
          'nobody-spotted':' fooled every single cat! Second dinner and dessert!',
          tie:' fooled the room and got a second dinner!',
          escaped:' fooled the room and got a second dinner!'
        }[how]
      }
    }
  }
})
