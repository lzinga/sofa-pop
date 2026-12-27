import assert from 'node:assert/strict'
import test from 'node:test'
import { challenges, deck } from '../games/copycats/prompts'
import { round } from '../games/copycats/round'
import { game } from '../games/copycats/game'
import { Absence } from '../core/Absence'
import { StepRound } from '../core/StepRound'

type Ask={question:string; note:string}
function table(size=4,turn=1,names='Cat') {
  let now=1e6
  const seats=Array.from({length:size},(_,i)=>({i,number:i+1,name:names,online:true,local:false,lost:undefined as number|undefined}))
  const absence=new Absence(()=>now)
  const t={seats,absence,r:new StepRound(round,seats,1,turn,seats),
    get odd(){return t.r.rules.hidden!.seat},
    get clue(){return t.r.rules.play[0]},
    get vote(){return t.r.rules.play[1]},
    ask:(seat:number)=>t.clue.prompt(seat,t.r) as Ask,
    act:(seat:number,value:unknown)=>t.r.act(seat,'step:'+t.r.id+':'+t.r.index,value),
    write(...but:number[]){for(const {number:n} of t.r.players)if(!but.includes(n))assert.equal(t.act(n,'Tuna'),undefined)},
    next(){assert.ok(t.r.advance());t.r.held=false},
    drop(...n:number[]){for(const s of n)Object.assign(seats[s-1],{online:false,lost:now});absence.look(seats)},
    back(...n:number[]){for(const s of n)Object.assign(seats[s-1],{online:true,lost:undefined});absence.look(seats)},
    wait(seconds:number){now+=seconds*1000},
    out(){const o=absence.offer(t.r);return o?.enough?o.people.map(p=>p.number):undefined},
    skip(){const next=absence.skip(t.r,absence.offer(t.r)?.key ?? '');if(next)t.r=next;return !!next}}
  return t
}

test('a deck deals everything once and never repeats across a shuffle',()=>{
  for(let run=0;run<200;run++){
    const deal=deck(['a','b','c'])
    let last=''
    for(let lap=0;lap<4;lap++){
      const hand=[deal(),deal(),deal()]
      assert.deepEqual([...hand].sort(),['a','b','c'])
      assert.notEqual(hand[0],last)
      last=hand[2]
    }
  }
  const single=deck(['only'])
  assert.deepEqual([single(),single()],['only','only'])
})

test('decks start in different orders',()=>{
  const cards=challenges[0].questions
  const orders=new Set(Array.from({length:20},()=>{
    const deal=deck(cards)
    return [deal(),deal(),deal()].map(c=>cards.indexOf(c)).join()
  }))
  assert.ok(orders.size>1)
})

test('there are plenty of distinct tickets that fit the screens',()=>{
  assert.deepEqual(challenges.map(c=>c.variant),['text','drawing','snack','meter'])
  assert.deepEqual(challenges.map(c=>c.questions.length>=(c.variant==='text'?24:12)),[true,true,true,true])
  const all=challenges.flatMap(c=>c.questions.flat())
  assert.equal(new Set(all).size,all.length)
  for(const question of all){
    assert.ok(question.length<=56,question)
    assert.match(question,/[?.]$/)
  }
})

test('each activity uses its whole deck before a ticket returns, with one odd ticket each time',()=>{
  challenges.forEach(({variant,questions},turn)=>{
    const seen=new Map<string,number>()
    for(let lap=0;lap<questions.length*2;lap++){
      const t=table(4,turn+1+lap*challenges.length)
      assert.equal(t.r.rules.variant,variant)
      assert.equal(t.r.stepName,variant)
      const prompts=t.seats.map(p=>t.ask(p.number).question), secret=t.ask(t.odd).question
      const main=prompts.find((_,i)=>i+1!==t.odd)!
      assert.equal(prompts.filter(p=>p===main).length,3)
      const pair=questions.find(q=>q.includes(main))!
      assert.ok(pair.includes(secret) && secret!==main)
      assert.ok(t.vote.cards!.question!.endsWith(main) && t.r.rules.footnote!.includes(secret))
      seen.set(pair[0],(seen.get(pair[0]) ?? 0)+1)
      if(lap===questions.length-1) assert.equal(seen.size,questions.length)
    }
    assert.ok([...seen.values()].every(n=>n===2))
  })
})

test('the rules on the TV match the points, and a tie is an escape',()=>{
  assert.equal(game.scoring,'Vote for the copycat: 2 points. Escape as the copycat: 3 points.')
  const play=(split:boolean)=>{
    const t=table(), odd=t.odd
    const [a,b,c]=t.seats.map(s=>s.number).filter(n=>n!==odd)
    t.write()
    t.next()
    for(const [seat,value] of [[a,odd],[b,odd],[c,split?a:odd],[odd,a]]) assert.equal(t.act(seat,value),undefined)
    assert.ok(t.act(a,b),'one vote each')
    t.next()
    return {r:t.r,points:[odd,a,b,c].map(n=>t.r.points().get(n))}
  }
  const caught=play(false), tie=play(true)
  assert.deepEqual(caught.points,[0,2,2,2])
  assert.match(caught.r.result(),/caught/)
  assert.deepEqual(tie.points,[3,2,2,0])
  assert.match(tie.r.result(),/fooled/)
  assert.equal(tie.r.rules.ending!(tie.r),'tie')
})

test('the verdict and the announcer notice a room that all agrees, and a cat nobody suspected',()=>{
  const verdict=(cats:number,suspects:number)=>{
    const t=table(cats), {r,odd}=t
    const others=t.seats.map(s=>s.number).filter(n=>n!==odd)
    t.write()
    t.next()
    t.act(odd,others[0])
    others.forEach((n,i)=>t.act(n,i<suspects?odd:others.find(o=>o!==n)!))
    t.next()
    const caught=r.rules.hidden!.caught(r)
    assert.equal(r.points().get(odd),caught?0:3)
    assert.ok(others.every((n,i)=>r.points().get(n)===(i<suspects?2:0)))
    const votes=suspects===1?'1 vote':suspects+' votes'
    assert.equal(r.rules.tally!(odd,r),'Copycat • '+votes)
    return r.rules.ending!(r)+': '+r.result()
  }
  assert.match(verdict(5,4),/^clean-sweep.* was caught! Every single cat/)
  assert.match(verdict(10,9),/^clean-sweep.* was caught! Every single cat/)
  assert.match(verdict(5,3),/^caught.* was caught! One dinner/)
  assert.match(verdict(4,3),/^caught.* was caught! One dinner/)
  assert.match(verdict(4,0),/^nobody-spotted.* fooled every single cat!/)
  assert.match(verdict(10,0),/^nobody-spotted.* fooled every single cat!/)
  assert.match(verdict(10,1),/^escaped.* fooled the room/)
})

test('without a single vote nobody is unmasked and nobody scores',()=>{
  const t=table()
  t.write()
  t.next()
  let now=0
  t.r.clock=()=>now
  t.r.startTimer()
  assert.equal(t.r.seconds,25)
  now=25000
  assert.ok(t.r.expire() && t.r.ready)
  assert.ok(t.r.view(1).sent && t.r.view(1).abstained)
  t.next()
  assert.match(t.r.result(),/No votes/)
  assert.equal(t.r.rules.ending!(t.r),undefined)
  assert.equal(t.r.rules.hidden!.caught(t.r),undefined)
  assert.deepEqual([...t.r.points().values()],[0,0,0,0])
})

test('each phone sees its own role and ticket while answering, and only the common question goes on TV',()=>{
  for(let n=1;n<=8;n++){
    const t=table(4,n), {r,odd}=t, {title,brief,recap,footnote}=r.rules
    const secret=t.ask(odd).question, common=t.ask(odd===1?2:1).question
    const early=[title,...brief,...recap!,t.clue.coach!,t.clue.aside!(),t.clue.aside!('Sam'),t.vote.title!,t.vote.aside!()]
    // The answers come first. The question waits for the discussion, and the odd one for the result.
    for(const line of early) assert.ok(!line.includes(common) && !line.includes(secret),line)
    assert.ok(t.vote.cards!.question!.includes(common) && !t.vote.cards!.question!.includes(secret))
    assert.equal(t.vote.aloud,common,'the announcer reads the common question')
    assert.equal(t.clue.aloud,undefined,'and never before the vote')
    assert.ok(footnote!.includes(common) && footnote!.includes(secret))
    r.held=true
    assert.equal(r.view(odd).step,undefined)
    r.held=false
    assert.equal(r.view(99).step,undefined)
    for(const {number} of r.players){
      const view=r.view(number), ask=view.step!.prompt as Ask
      assert.equal(ask.note,number===odd?'You’re the copycat':'You’re a regular cat')
      assert.equal(ask.question,t.ask(number).question)
      assert.ok(!JSON.stringify(view).includes(number===odd?common:secret))
      assert.equal(t.act(number,['Tuna','[[1,10,10,15,12]]','07','10'][(n-1)%4]),undefined)
      assert.equal((r.view(number).step?.prompt as Ask|undefined)?.note,undefined)
    }
    assert.ok(r.advance() && r.held,'the TV deals the clues first')
    r.held=false
    for(const {number} of r.players) for(const word of [secret,'You’re'])
      assert.ok(!JSON.stringify(r.view(number)).includes(word))
    const ballot=r.view(1).step!.prompt as {entries:{seat:number; label:string; detail:string}[]}
    assert.deepEqual(ballot.entries.map(e=>e.seat),r.order.filter(seat=>seat!==1),'the order of the cards on the TV')
    assert.deepEqual(ballot.entries.map(e=>e.detail),ballot.entries.map(e=>game.cast[e.seat-1].name))
  }
})

test('the TV checks every ticket type, and a cat that runs out of time still has a clue',()=>{
  const good=['Can opener','[[1,10,10,15,12],[4,0,160]]','07','10']
  const bad=[['','x'.repeat(25),7,null],['[]','[[0,1]]','[[0,241,0]]','[[5,3,5]]','[[1,2,3]]'.repeat(4000)],['11','70','09','034',12],['-1','11','2.2','01',5]]
  for(let n=1;n<=32;n++){
    const t=table(10,n), mode=(n-1)%4
    let now=0
    t.r.clock=()=>now
    for(const answer of bad[mode])assert.ok(t.act(1,answer),String(answer))
    t.r.startTimer()
    assert.equal(t.r.seconds,[30,60,20,15][mode])
    assert.equal(t.act(1,good[mode]),undefined)
    assert.equal(t.r.act(2,'draft:1:0',good[mode]),undefined)
    now=1e6
    assert.ok(t.r.expire() && t.r.ready)
    const clues=t.r.answers(t.clue)
    assert.equal(clues.size,10)
    assert.equal(clues.get(2),good[mode],'what somebody had so far beats a stand-in')
    assert.deepEqual([1,2,3].map(seat=>t.r.standIn(t.clue,seat)),[false,false,true])
    assert.deepEqual([1,2,3].map(seat=>[t.r.view(seat).auto,t.r.view(seat).kept]),[[false,false],[false,true],[true,false]])
    for(const clue of clues.values())assert.ok(t.clue.step.valid(clue,{question:''}))
    t.next()
    assert.match(t.r.rules.tally!(3,t.r),/^Auto • /)
    assert.ok(!t.r.rules.tally!(2,t.r).includes('Auto'))
  }
})

test('the unmasking stays on the TV until it is over',()=>{
  const t=table()
  t.write()
  t.next()
  for(const {number:n} of t.seats)t.act(n,n%4+1)
  assert.ok(t.r.advance())
  assert.ok(t.r.held && t.r.phase==='result')
  for(const {number:n} of t.seats){
    const view=t.r.view(n)
    assert.ok(view.wait && !view.sent && view.result===undefined && view.score===undefined)
  }
  t.r.held=false
  assert.equal(t.r.view(1).result,t.r.result())
})

test('a lost phone may mean a new deal, without telling who was odd',()=>{
  for(const size of [4,10])for(const held of [false,true])for(const who of ['odd','plain']){
    const t=table(size), odd=t.odd, n=who==='odd'?odd:odd%size+1, before=t.r, question=t.vote.cards!.question
    t.r.held=held
    if(!held)t.write(n)
    t.drop(n)
    t.wait(31)
    assert.deepEqual(t.out(),[n],'the button never depends on the role')
    assert.ok(t.skip())
    // Before anybody has seen a question it is always a new deal, so that tells nothing either.
    assert.equal(t.r!==before,held || who==='odd')
    if(t.r===before) { assert.ok(t.r.ready); continue }
    assert.equal(t.r.rules.variant,before.rules.variant)
    assert.notEqual(t.vote.cards!.question,question)
    assert.ok(t.r.held && t.r.players.length===size-1 && t.r.players.some(p=>p.number===t.odd))
    if(!held){
      assert.match(t.r.rules.brief[0],/New secret questions/)
      assert.ok(!/copycat|odd|was caught/i.test(t.r.rules.brief.join(' ')))
    }
    t.r.held=false
    const other=t.r.players[0].number
    assert.ok(t.r.act(other,'step:1:0','Tuna'),'the old question is closed')
    // Back during the new question: nothing to answer, but the vote is open to everybody.
    t.back(n)
    assert.ok(t.r.view(n).wait && !t.r.view(n).step)
    t.write()
    t.next()
    assert.ok(!t.r.pending.some(p=>p.number===n),'nobody waits for that vote')
    assert.equal(t.act(n,t.odd),undefined)
    for(const p of t.r.players)t.act(p.number,p.number===t.odd?other===t.odd?t.r.players[1].number:other:t.odd)
    t.next()
    assert.equal(t.r.points().get(n),2)
  }
})

test('an unfinished answer of the copycat is enough to go on',()=>{
  const t=table(), odd=t.odd, before=t.r
  assert.equal(t.r.act(odd,'draft:1:0','Tuna'),undefined)
  t.write(odd)
  t.drop(odd)
  t.wait(31)
  assert.ok(t.skip() && t.r===before && t.r.ready)
  assert.equal(t.r.answers(t.clue).get(odd),'Tuna')
})

test('three cats are needed, and the round goes on when the copycat only misses the vote',()=>{
  const t=table()
  t.write(1,2)
  t.drop(1,2)
  t.wait(31)
  assert.equal(t.absence.offer(t.r)?.enough,false)
  assert.equal(t.skip(),false)
  t.back(1)
  t.act(1,'Tuna')
  assert.deepEqual(t.out(),[2])

  const v=table(), odd=v.odd, others=[1,2,3,4].filter(n=>n!==odd), before=v.r
  v.write()
  v.next()
  others.forEach(n=>assert.equal(v.act(n,odd),undefined))
  v.drop(odd)
  v.wait(31)
  assert.ok(v.skip() && v.r===before)
  v.next()
  assert.ok(v.r.rules.hidden!.caught(v.r))
  assert.equal(v.r.points().get(odd),0)
  // Three cats can play the next round. Two can finish its vote, but not start another.
  assert.ok(v.absence.canDeal(v.r))
  v.r=new StepRound(round,v.absence.present(v.seats),2,2,v.seats)
  for(const n of others)assert.equal(v.act(n,'[[1,10,10,15,12]]'),undefined)
  v.next()
  v.act(others[1],others[0])
  v.act(others[2],others[0])
  v.drop(others[0])
  v.wait(31)
  assert.ok(v.skip())
  v.next()
  assert.equal(v.absence.canDeal(v.r),false)
  v.back(odd)
  assert.equal(v.absence.canDeal(v.r),true)
})

test('the game explains itself on the TV, briefly',()=>{
  for(let n=1;n<=8;n++){
    const {brief,recap}=table(4,n).r.rules
    assert.ok(brief.length>=1 && brief.length<=3 && recap!.length<=2)
    assert.ok([...brief,...recap!].every(line=>line.length<=95))
    assert.ok(table(4,n).clue.aside!('Sam').includes('Sam'))
  }
})

test('with fewer than three clues left there is nothing to compare, so it is a new deal',()=>{
  const t=table(), [a,b]=[1,2,3,4].filter(n=>n!==t.odd), seat=(n:number)=>t.seats[n-1]
  t.write(a,b)
  assert.equal(t.r.excuse([seat(a)]),true)
  assert.equal(t.r.excuse([seat(b)]),false)
})
