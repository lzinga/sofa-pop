import assert from 'node:assert/strict'
import test from 'node:test'
import { RoundState } from '../core/RoundState'
import { StepRound } from '../core/StepRound'
import { games } from '../src/catalog'

const six=()=>Array.from({length:6},(_,i)=>({number:i+1,i,name:'Seat '+(i+1),local:false,online:true}))
function deal(id:string, turn=1) {
  const r=new RoundState(games.find(g=>g.id===id)!.round!,six(),1,turn)
  let now=0
  r.clock=()=>now
  return {r,wait(ms:number){now+=ms}}
}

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

test('every game produces valid timeouts for each private prompt',()=>{
  for(const [id,limits] of Object.entries({
    'front-page-faces':[90], 'noise-complaint':[45]
  })){
    for(const [i,seconds] of limits.entries()){
      const {r,wait}=deal(id,i+1)
      r.startTimer()
      assert.equal(r.seconds,seconds,id+' turn '+(i+1))
      wait(seconds*1000+6000)
      assert.ok(r.expire() && r.ready)
      for(const p of r.players){
        const entry=r.entries.get(p.number)!
        assert.ok(r.game.valid(entry,r.rules.prompt(p.number),r.rules.variant))
        if(id==='front-page-faces') assert.ok(!entry.includes('data:'))
      }
      assert.ok(r.advance())
      r.startTimer()
      assert.equal(r.seconds,25)
      wait(25000)
      assert.ok(r.expire() && r.ready)
      assert.equal(r.votes.size,0)
      assert.ok(r.view(1).sent && r.view(1).abstained)
      assert.ok(r.advance())
      assert.equal(r.ending,undefined)
      assert.match(r.result(),/No votes/)
      assert.ok([...r.points().values()].every(n=>n===0))
    }
  }
})

test('one shuffle for the TV and every phone, absent seats removed, late voters abstain',t=>{
  const {r,wait}=deal('front-page-faces')
  const shuffle=t.mock.method(Math,'random',()=>0)
  const next=deal('front-page-faces').r
  shuffle.mock.restore()
  assert.deepEqual(next.order,[2,3,4,5,6,1])
  const [absent,...present]=r.players
  assert.ok(r.excuse([absent],2))
  for(const p of present)assert.equal(r.act(p.number,'write:1','🤩'),undefined)
  assert.ok(r.advance())
  r.startTimer()
  const order=r.order.filter(n=>n!==absent.number)
  for(const p of present)assert.deepEqual(r.view(p.number).choices,order)
  assert.equal(r.act(order[0],'vote:1',order[1]),undefined)
  wait(25000)
  assert.ok(r.expire())
  assert.deepEqual(r.view(order[1]).choices,order)
  assert.ok(!r.view(order[0]).abstained && r.view(order[1]).abstained)
  assert.ok(r.act(order[1],'vote:1',order[0]))
  assert.ok(r.advance())
  assert.equal(r.votes.size,1)
  assert.equal(r.count(order[1]),1)
})

test('sound drafts are private and expiry fills only gaps in the latest arrangement',()=>{
  const {r,wait}=deal('noise-complaint')
  const latest='012', original='456'
  r.held=true
  assert.ok(r.act(1,'draft:1',latest))
  r.held=false
  r.startTimer()
  assert.ok(r.act(1,'draft:2',latest))
  assert.ok(r.act(7,'draft:1',latest))
  assert.ok(r.act(1,'draft:1','12345'))
  assert.ok(r.act(1,'draft:1','oops'))
  assert.equal(r.act(1,'draft:1','765'),undefined)
  const before=r.view(2)
  assert.equal(r.act(1,'draft:1',latest),undefined)
  assert.deepEqual(r.view(2),before)
  assert.equal(r.act(2,'draft:1',original),undefined)
  assert.ok(r.act(2,'draft:1','9'))
  assert.equal(r.act(2,'draft:1','-4-'),undefined)
  assert.ok(!r.view(1).sent && !r.entries.size)
  for(const {number:n} of r.players.slice(2)){
    assert.equal(r.act(n,'write:1','123'),undefined)
    assert.ok(r.act(n,'draft:1','0000'))
  }
  wait(45000)
  assert.ok(r.act(1,'draft:1','9999'))
  assert.ok(r.expire())
  assert.equal(r.entries.get(1),latest)
  const filled=r.entries.get(2)!
  assert.equal(filled[1],'4')
  assert.ok(r.game.valid(filled,r.rules.prompt(2)))
  assert.ok(r.advance())
  assert.ok(r.act(1,'draft:1',latest))
  assert.ok(deal('front-page-faces').r.act(1,'draft:1','1234'))
})

test('a new game can keep a text draft and score it without engine changes',()=>{
  const seats=deal('noise-complaint').r.players.slice(0,3)
  const r=new RoundState({
    create:()=>({title:'Test',question:'Pick',prompt:()=>'',reveal:'Done',
      score:(seat,round)=>round.count(seat)*5}),
    compose(){},card(){},
    validDraft:value=>/^[a-z]+$/.test(value),
    valid:value=>value.length>0,
    timeout:()=> 'pass'
  },seats,1)
  let now=0
  r.clock=()=>now
  r.startTimer()
  assert.ok(r.act(1,'draft:1','0123'))
  assert.equal(r.act(1,'draft:1','orange'),undefined)
  now=30000
  assert.ok(r.expire())
  assert.deepEqual([...r.entries.values()],['orange','pass','pass'])
  assert.ok(r.advance())
  assert.equal(r.act(1,'vote:1',2),undefined)
  assert.equal(r.act(2,'vote:1',1),undefined)
  assert.equal(r.act(3,'vote:1',1),undefined)
  assert.ok(r.advance())
  assert.deepEqual([...r.points().values()],[10,5,0])
})
