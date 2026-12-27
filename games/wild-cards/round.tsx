import { shuffle } from '../../core/deck'
import { ballotStep } from '../../core/steps/ballot'
import { letter } from '../../core/steps/choice'
import { defineRound, type Placed } from '../../core/steps/step'
import type { StepRound } from '../../core/StepRound'
import { view } from '../../core/view'
import { cardsStep, spares, type Hand } from './cards'
import { prompts } from './prompts'

type Prompt=typeof prompts[number]
let deck:Prompt[]=[]
// Keep the last full match away from the top when a new deck starts.
let recent:Prompt[]=[]
function draw(n:number,names:string[]) {
  if(deck.length<n){
    const held=new Set([...recent,...deck])
    deck.push(...shuffle(prompts.filter(p=>!held.has(p))),...shuffle([...held]))
  }
  const hand=deck.splice(0,n)
  recent=[...recent,...hand].slice(-21)
  return hand.map(p=>({...p,question:p.question.replace('{name}',()=>names[Math.floor(Math.random()*names.length)])}))
}

const write=cardsStep(60)
const encore=cardsStep(35)
const vote=ballotStep({seconds:12})
const finale=ballotStep({seconds:25})

/** One card of one player. */
interface Line { seat:number; card:number }
/** Cards that face each other in one vote, or in two for the Flip. */
interface Matchup { lines(round:StepRound):Line[]; votes:Placed<any,number>[] }

const votesFor=(round:StepRound,{lines}:Matchup,placed:Placed<any,number>,seat:number)=>
  [...round.answers(placed).values()].filter(i=>lines(round)[i].seat===seat).length

export const round=defineRound({
  steps:{write,encore,vote,finale},
  fewest:3,
  timeoutMessage:'Time! Flip saved your cards and filled any gaps.',
  deal({players,names,turn}) {
    const stage=(turn-1)%3, big=stage===2, flip=stage===1, pool=big?200:flip?50:100
    const ring=shuffle(players), n=ring.length, spare=spares()
    const questions=draw(big?1:n,ring.map(seat=>names.get(seat)!))
    // Neighbours in the ring share a question. It is the first card of one and the second of the other.
    const hands=new Map(ring.map((seat,i):[number,Hand]=>[seat,
      {cards:(big?[questions[0]]:[questions[i],questions[(i+n-1)%n]]).map(({question,hint})=>({question,hint}))}]))
    const written=(big?encore:write).ask(seat=>hands.get(seat)!,{
      label:'Create',coach:big?'One last punchline. Make it count!':'Two cards each. Keep your answers secret!',
      aside:late=>late?late+', Flip is saving your spot!':'No peeking at other phones!'
    })
    /** Flip steps in for somebody who left without sending anything. */
    const text=(r:StepRound,{seat,card}:Line)=>r.answers(written).get(seat)?.[card] ?? spare[(ring.indexOf(seat)+card*5)%spare.length]
    const auto=(r:StepRound,seat:number)=>!r.answers(written).has(seat) || r.standIn(written,seat)

    /** The cards of a matchup on the TV. Names and votes stay hidden until it is over. */
    const table=(matchup:Matchup,over=false)=>view(r=>{
      const lines=matchup.lines(r), {votes}=matchup
      return <div class={big?'cards big':'cards'} style={{'--cols':big?Math.ceil(lines.length/2):2}}>
        {lines.map((line,i)=>{
          const tallies=votes.map(placed=>({mine:votesFor(r,matchup,placed,line.seat),all:r.answers(placed).size}))
          const shares=tallies.map(({mine,all})=>all?mine+' / '+all:'No votes')
          return <section class={over && tallies.some(({mine,all})=>mine>all/2)?'won':''}>
            <i>{letter(i)}</i>
            <span class={text(r,line).length>42?'long':''}>{text(r,line)}</span>
            {over && <>
              <b>{r.name(line.seat)}{auto(r,line.seat) && ' · Auto'}</b>
              <small>{flip?'First '+shares[0]+'   •   Flip '+shares[1]:shares[0]+(tallies[0].all?' votes':'')}</small>
            </>}
          </section>
        })}
      </div>
    })
    const options=(matchup:Matchup)=>(seat:number,r:StepRound)=>matchup.lines(r).map(line=>text(r,line))

    function duel(i:number,at:number):Matchup {
      const writers=[ring[i],ring[(i+1)%n]], cards=shuffle([{seat:writers[0],card:0},{seat:writers[1],card:1}])
      const matchup:Matchup={lines:()=>cards,votes:[]}, asked=[questions[i].question,...flip?['Flip! '+questions[i].flip]:[]]
      asked.forEach((question,part)=>{
        const last=part===asked.length-1
        matchup.votes.push(vote.ask((seat,r)=>({question,options:options(matchup)(seat,r)}),{
          // Somebody who came back in the middle of the round may judge too.
          who:r=>r.seated.map(p=>p.number).filter(seat=>!writers.includes(seat)),
          label:'Vote '+(at*asked.length+part+1)+' of '+n*asked.length,title:question,
          announce:part?'flip':undefined,
          aside:late=>late?'Still choosing: '+late+'. Take your time!':'Vote for the funniest card. Writers sit this one out!',
          show:table(matchup),reveal:last?table(matchup,true):undefined,
          pace:{show:1,done:1,reveal:3}
        }))
      })
      return matchup
    }
    function everybody():Matchup {
      const lines=(r:StepRound)=>r.order.filter(seat=>r.answers(written).has(seat)).map(seat=>({seat,card:0}))
      const matchup:Matchup={lines,votes:[]}, {question}=questions[0]
      matchup.votes.push(finale.ask((seat,r)=>{
        const mine=lines(r).findIndex(line=>line.seat===seat)
        return {question,options:options(matchup)(seat,r),...mine>=0 && {mine}}
      },{
        who:r=>r.seated.map(p=>p.number),
        label:'Vote 1 of 1',title:question,announce:'final-vote',show:table(matchup),
        aside:late=>late?'Still choosing: '+late+'. Take your time!':'Pick your favourite on your phone.'
      }))
      return matchup
    }
    const matchups=big?[everybody()]:shuffle(ring.map((_,i)=>i)).map(duel), votes=matchups.flatMap(m=>m.votes)
    return {
      title:['Open Mic','The Flip','The Big One'][stage],
      variant:['open','flip','final'][stage],
      brief:big?['One question for everyone.','One vote each. Split 200 points!']:
        flip?['Write two fresh answers.','After each vote, Flip swaps the question.','Same answers. New vote. 50 points each time!']:
        ['Answer both cards on your phone.','Two writers face off. Everyone else votes!'],
      recap:['Write your punchlines. Vote on everybody else’s cards!'],
      play:[written,...votes],
      gallery:written,
      suspense:'Round scores',
      score:(seat,r)=>Math.round(matchups.flatMap(m=>m.votes.map(placed=>
        pool*votesFor(r,m,placed,seat)/(r.answers(placed).size || 1))).reduce((a,b)=>a+b,0)),
      tally(seat,r) {
        const count=matchups.reduce((sum,m)=>sum+m.votes.reduce((sum,placed)=>sum+votesFor(r,m,placed,seat),0),0)
        return (auto(r,seat)?'Auto • ':'')+count+(count===1?' vote':' votes')
      },
      result(r) {
        if(!votes.some(placed=>r.answers(placed).size)) return 'No votes this round. No points awarded.'
        const [first,second]=[...r.points()].sort((a,b)=>b[1]-a[1])
        return first[1]===second[1]?'Tied for first this round!':r.name(first[0])+' wins this round!'
      }
    }
  }
})
