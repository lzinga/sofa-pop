import type { StepRound } from '../StepRound'
import type { Choice } from './choice'
import type { AskOptions, Placed, Step, StepRules } from './step'

type FavouriteOptions=Pick<AskOptions<number>,'title'|'label'|'coach'|'aside'|'announce'|'aloud'> & {
  cards?:Partial<NonNullable<AskOptions<number>['cards']>>
}

/**
 * Everybody votes for the best answer to an earlier step, never their own. A vote is one point, the top card
 * gets one more and a tie counts for all. Put vote in play and spread rules into what deal returns.
 * Nobody learns whose card is whose before the result, on the TV or on a phone. step is a ballotStep without letters.
 */
export function favourite(from:Placed,step:Step<Choice,number>,question:string,{cards:look,...options}:FavouriteOptions={}) {
  const cards=(r:StepRound)=>r.order.filter(seat=>r.answers(from).has(seat)), anonymous=look?.anonymous ?? 'Answer'
  const vote=step.ask((seat,r)=>{
    const seats=cards(r), mine=seats.indexOf(seat)
    return {question,options:seats.map((_,i)=>anonymous+' '+(i+1)),...mine>=0 && {mine}}
  },{
    label:'Vote',
    aside:late=>late?'Still choosing: '+late+'. Take your time!':'Pick your favourite. Not your own, nice try!',
    ...options,
    cards:{from,...look,anonymous},
    // Somebody who comes back without a card may still judge.
    who:r=>r.seated.map(p=>p.number).filter(seat=>cards(r).some(n=>n!==seat)),
    // Two people could only vote for each other. A third one in the room can judge.
    pass:r=>cards(r).length===2 && !r.seated.some(p=>p.online && !r.answers(from).has(p.number))?
      'Only two in this one, so both share the win!':undefined
  })

  const count=(r:StepRound,seat:number)=>r.passed(vote)?Number(r.answers(from).has(seat)):[...r.answers(vote).values()].filter(n=>cards(r)[n]===seat).length
  function standing(r:StepRound) {
    const votes=r.answers(vote), ranks=cards(r).map(seat=>({seat,votes:count(r,seat)})).sort((a,b)=>b.votes-a.votes)
    const [first,second]=ranks, high=first?.votes ?? 0
    return {first,high,second:second?.votes ?? 0,cards:ranks.length,tie:high>0 && second?.votes===high,
      /** Everybody who could have voted for the first card, and its owner. */
      table:votes.size+Number(!!first && !votes.has(first.seat))}
  }
  const rules={
    gallery:from,
    score(seat,r) {
      const votes=count(r,seat), {high}=standing(r)
      return votes+Number(high>0 && votes===high)
    },
    tally(seat,r) {
      const votes=count(r,seat)
      return (r.standIn(from,seat)?'Auto • ':'')+votes+(votes===1?' vote':' votes')
    },
    result(r) {
      const {first,high,second,cards,tie,table}=standing(r)
      if(!high) return 'No votes this round. No points awarded.'
      if(tie) return cards===2?'Only two in this one, so you both win!':'It’s a tie! Look for the gold cards.'
      // At a small table a clean sweep or a single vote between two cards is nothing special.
      const cheer=table<5?'':high===table-1?' Every single vote!':high-second===1?' By a whisker!':''
      return r.name(first.seat)+' wins!'+cheer
    },
    ending(r) {
      const {high,cards,tie,table}=standing(r)
      if(!high || tie && cards===2) return
      return tie?'tie':table>=5 && high===table-1?'clean-sweep':'winner'
    }
  } satisfies Partial<StepRules>
  return {vote,rules}
}
