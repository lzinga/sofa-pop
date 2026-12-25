import assert from 'node:assert/strict'
import test from 'node:test'
import { challenges, deck } from '../games/copycats/prompts'
import { round } from '../games/copycats/round'
import { game } from '../games/copycats/game'
import { RoundState } from '../core/RoundState'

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
  const players=[1,2,3,4]
  challenges.forEach(({variant,questions},turn)=>{
    const seen=new Map<string,number>()
    for(let lap=0;lap<questions.length*2;lap++){
      const r=round.create(players,turn+1+lap*challenges.length)
      assert.equal(r.variant,variant)
      const prompts=players.map(r.prompt)
      const main=prompts.find((_,i)=>players[i]!==r.odd)!
      assert.equal(prompts.filter(p=>p===main).length,3)
      const pair=questions.find(q=>q.includes(main))!
      assert.ok(pair.includes(r.prompt(r.odd!)) && r.prompt(r.odd!)!==main)
      assert.ok(r.question.endsWith(main) && r.reveal.includes(r.prompt(r.odd!)))
      seen.set(pair[0],(seen.get(pair[0]) ?? 0)+1)
      if(lap===questions.length-1) assert.equal(seen.size,questions.length)
    }
    assert.ok([...seen.values()].every(n=>n===2))
  })
})

test('the rules on the TV match the points, and a tie is an escape',()=>{
  assert.equal(game.scoring,'Vote for the copycat: 2 points. Escape as the copycat: 3 points.')
  const seats=[1,2,3,4].map(number=>({i:number-1,number,name:'Cat',online:true,local:false}))
  const play=(split:boolean)=>{
    const r=new RoundState(round,seats,1), odd=r.rules.odd!
    const [a,b,c]=seats.map(s=>s.number).filter(n=>n!==odd)
    for(const {number} of seats) r.act(number,'write:1','Tuna')
    r.advance()
    r.act(a,'vote:1',odd)
    r.act(b,'vote:1',odd)
    r.act(c,'vote:1',split?a:odd)
    r.act(odd,'vote:1',a)
    r.advance()
    return {r,points:[odd,a,b,c].map(n=>r.points().get(n))}
  }
  const caught=play(false), tie=play(true)
  assert.deepEqual(caught.points,[0,2,2,2])
  assert.match(caught.r.result(),/caught/)
  assert.deepEqual(tie.points,[3,2,2,0])
  assert.match(tie.r.result(),/fooled/)
})

test('the verdict notices a room that all agrees, and a cat nobody suspected',()=>{
  const verdict=(cats:number,suspects:number)=>{
    const seats=Array.from({length:cats},(_,i)=>({i,number:i+1,name:'Cat',online:true,local:false}))
    const r=new RoundState(round,seats,1), odd=r.rules.odd!
    const others=seats.map(s=>s.number).filter(n=>n!==odd)
    for(const {number} of seats) r.act(number,'write:1','Tuna')
    r.advance()
    r.act(odd,'vote:1',others[0])
    others.forEach((n,i)=>r.act(n,'vote:1',i<suspects?odd:others.find(o=>o!==n)!))
    assert.ok(r.advance())
    assert.equal(r.points().get(odd),r.caught?0:3)
    assert.ok(others.every((n,i)=>r.points().get(n)===(i<suspects?2:0)))
    return r.result()
  }
  assert.match(verdict(5,4),/was caught! Every single cat/)
  assert.match(verdict(10,9),/was caught! Every single cat/)
  assert.match(verdict(5,3),/was caught! One dinner/)
  assert.match(verdict(4,3),/was caught! One dinner/)
  assert.match(verdict(4,0),/fooled every single cat!/)
  assert.match(verdict(10,0),/fooled every single cat!/)
  assert.match(verdict(10,1),/fooled the room/)
})

test('each phone sees its own role and ticket while answering, and only the common question goes on TV',()=>{
  for(let n=1;n<=8;n++){
    const r=new RoundState(round,[1,2,3,4].map(number=>({i:number-1,number,name:'Cat',online:true,local:false})),n)
    const {odd,brief,coach,voteCoach,question,title,prompt,tease,reveal}=r.rules
    for(const line of [title,...brief!,coach!,voteCoach!,question]) assert.ok(!line.includes(prompt(odd!)),line)
    const common=prompt(odd===1?2:1)
    // The answers come first. The question waits for the discussion, and the odd one for the result.
    for(const line of [tease!,title,...brief!,coach!,voteCoach!]) assert.ok(!line.includes(common),line)
    assert.ok(question.includes(common) && reveal.includes(common) && reveal.includes(prompt(odd!)))
    r.held=true
    assert.equal(r.view(odd!).role,undefined)
    r.held=false
    assert.equal(r.view(99).role,undefined)
    for(const {number} of r.players){
      const view=r.view(number)
      assert.equal(view.role,number===odd?'You’re the copycat':'You’re a regular cat')
      assert.equal(view.prompt,prompt(number))
      assert.ok(!JSON.stringify(view).includes(number===odd?common:prompt(odd!)))
      r.entries.set(number,'test')
      assert.equal(r.view(number).role,undefined)
    }
    assert.ok(r.advance())
    for(const {number} of r.players)assert.equal(r.view(number).role,undefined)
  }
})
