import assert from 'node:assert/strict'
import test from 'node:test'
import { StepRound } from '../core/StepRound'
import { games } from '../src/catalog'
import { advance, face, send, vote } from './faces'

const six=()=>Array.from({length:6},(_,i)=>({number:i+1,i,name:'Seat '+(i+1),local:false,online:true}))

test('TV clock starts only with the prompt, survives redraws, pauses and extends precisely',()=>{
  // Every kind of round shares this clock.
  const r=new StepRound(games.find(g=>g.id==='copycats')!.play!,six(),1), clue=r.rules.play[0]
  let now=0
  const wait=(ms:number)=>{now+=ms}
  r.clock=()=>now
  r.held=true
  r.startTimer()
  wait(20000)
  assert.equal(r.seconds,undefined)
  r.held=false
  r.startTimer()
  wait(1250)
  r.startTimer()
  assert.equal(r.view(2).seconds,29)
  assert.ok(r.pauseTimer(true))
  wait(40000)
  assert.ok(!r.expire() && r.view(3).paused)
  assert.equal(r.seconds,29)
  assert.ok(!r.extend(-10))
  assert.ok(r.extend())
  assert.equal(r.seconds,44)
  assert.equal(r.duration,45)
  assert.ok(r.pauseTimer(false))
  wait(43749)
  assert.equal(r.seconds,1)
  assert.equal(r.act(1,'step:1:0','Tuna'),undefined)
  wait(1)
  assert.equal(r.seconds,0)
  assert.ok(!r.extend() && !r.pauseTimer(true))
  assert.ok(r.act(2,'step:1:0','Late'))
  assert.ok(r.expire() && !r.expire())
  assert.ok(r.ready && r.timedOut.size===5)
  assert.equal(r.answers(clue).get(1),'Tuna')
  assert.ok(!r.view(1).auto && r.view(2).auto && r.view(2).sent)
  assert.ok(r.advance())
  assert.equal(r.seconds,undefined)
  assert.ok(!r.view(2).auto && !r.view(2).sent)
  assert.ok(!r.standIn(clue,1) && r.standIn(clue,2),'the result still knows')
})

test('an unfinished photo stays private, missed votes abstain and a round without votes scores nothing',()=>{
  const r=new StepRound(face.play!,six(),1), [made]=r.rules.play
  let now=0
  r.clock=()=>now
  r.held=false
  r.startTimer()
  assert.equal(r.seconds,90)
  now+=96000
  assert.ok(r.expire() && r.ready)
  for(const {face} of r.answers<{face:string}>(made).values()) assert.ok(!face.includes('data:'))
  advance(r)
  r.startTimer()
  assert.equal(r.seconds,25)
  assert.equal(vote(r,1,2),undefined)
  now+=25000
  assert.ok(r.expire() && r.ready)
  assert.ok(!r.view(1).abstained && r.view(2).sent && r.view(2).abstained)
  assert.ok(vote(r,2,1),'too late')
  assert.ok(advance(r))
  assert.match(r.result(),/^#2 .* wins!/)
})

test('one shuffle for the TV and every ballot, without absent seats or names',()=>{
  const r=new StepRound(face.play!,six(),1)
  assert.ok(r.excuse([r.players[2]]))
  for(const n of [1,2,4,5,6]) send(r,n)
  assert.ok(advance(r))
  const ballot=(n:number)=>r.view(n).step!.prompt as {options:string[];mine?:number}
  assert.deepEqual([1,2,4,5,6].map(n=>ballot(n).mine),[1,2,4,5,6].map(n=>r.order.filter(seat=>seat!==3).indexOf(n)))
  assert.ok(!('mine' in ballot(3)),'back in time to judge')
  for(const n of [1,2,3]) {
    assert.deepEqual(ballot(n).options,['Edition 1','Edition 2','Edition 3','Edition 4','Edition 5'])
    assert.ok(!JSON.stringify(r.view(n)).includes('Seat'),'nobody learns whose card it is')
  }
})
