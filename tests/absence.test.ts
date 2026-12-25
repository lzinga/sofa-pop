import assert from 'node:assert/strict'
import test from 'node:test'
import { Absence } from '../core/Absence'
import { Match } from '../core/Match'
import { RoundState } from '../core/RoundState'
import { Room } from '../core/net'
import type { Seat } from '../core/net/room'
import { games } from '../src/catalog'

const face=games.find(g=>g.id==='front-page-faces')!, cats=games.find(g=>g.id==='copycats')!, noise=games.find(g=>g.id==='noise-complaint')!
const entry=(r:RoundState,seat:number)=>r.game===cats.round?(r.rules.variant==='drawing'?'[[1,10,10,15,12]]':'Tuna'):r.game===face.round?'🤩':
  Array.from({length:8},(_,j)=>String(j).repeat(4)).find(v=>r.game.valid(v,r.rules.prompt(seat),r.rules.variant))!

/** A table with a pretend clock. It follows the TV: held first, then released. */
function table(game:typeof face,size:number){
  let now=1e6
  const absence=new Absence(()=>now)
  const seats:Seat[]=Array.from({length:size},(_,i)=>({i,number:i+1,name:'P'+(i+1),online:true,local:false}))
  const t={absence,seats,r:new RoundState(game.round!,seats,1),
    drop(...n:number[]){for(const s of n)Object.assign(seats[s-1],{online:false,lost:now});absence.look(seats)},
    back(...n:number[]){for(const s of n)Object.assign(seats[s-1],{online:true,lost:undefined});absence.look(seats)},
    wait(seconds:number){now+=seconds*1000;if(!t.r.held)for(let i=0;i<seconds;i++)absence.tick(t.r)},
    write(...but:number[]){for(const {number:n} of t.r.players)if(!but.includes(n))assert.equal(t.r.act(n,'write:'+t.r.id,entry(t.r,n)),undefined)},
    vote(seat:number,value:number){return t.r.act(seat,'vote:'+t.r.id,value)},
    out(){const o=absence.offer(t.r);return o?.enough?o.people.map(p=>p.number):undefined},
    skip(key=absence.offer(t.r)?.key ?? ''){const next=absence.skip(t.r,key);if(next)t.r=next;return !!next},
    deal(){assert.ok(absence.canDeal(t.r));t.r=new RoundState(game.round!,absence.present(seats),t.r.id+1,t.r.turn+1,seats)}
  }
  return t
}

test('writing: the host may go on after 30 seconds, once everybody else has sent',()=>{
  for(const size of [3,10])for(const game of [face,noise]){
    const t=table(game,size)
    t.write(1,size)
    t.drop(size)
    t.wait(31)
    assert.equal(t.out(),undefined,'somebody is still busy')
    t.r.act(1,'write:1',entry(t.r,1))
    assert.deepEqual(t.out(),[size])
    assert.equal(t.r.ready,false,'nothing happens by itself')
    assert.ok(t.skip())
    assert.ok(t.r.ready && t.r.advance())
    assert.equal(t.r.crowd.length,size-1)
    assert.ok(t.vote(1,size),'no card, no votes')
    assert.ok(!t.r.view(1).choices!.includes(size))
    // Back in time to vote, but nobody waits for it.
    t.back(size)
    assert.equal(t.r.view(size).phase,'vote')
    if(size===10){
      assert.equal(t.vote(size,1),undefined)
      assert.equal(t.r.crowd.length,size)
    }
    for(let n=1;n<size;n++)assert.equal(t.vote(n,n===1?2:1),undefined)
    assert.ok(t.r.advance())
    const match=new Match(4)
    match.record(t.r)
    assert.equal(match.standings().some(s=>s.seat===size),size===10)
    t.deal()
    assert.equal(t.r.players.length,size,'back in by itself')
  }
})

test('returning or answering first makes a late press useless',()=>{
  const t=table(face,4)
  t.write(4)
  t.drop(4)
  t.wait(29)
  assert.equal(t.out(),undefined)
  t.wait(1)
  const key=t.absence.offer(t.r)!.key
  t.back(4)
  assert.equal(t.out(),undefined)
  assert.equal(t.skip(key),false)
  assert.equal(t.r.view(4).wait,undefined)
  assert.equal(t.r.view(4).prompt,t.r.rules.title)
  // A new dropout starts a new wait. A quick reload never counts as silence.
  t.drop(4)
  t.wait(29)
  assert.equal(t.out(),undefined)
  t.wait(1)
  assert.ok(t.skip())
  assert.equal(t.skip(key),false,'a double press')
  t.back(4)
  assert.ok(t.r.view(4).wait)
  assert.equal(t.r.act(4,'write:1','🤩'),'That step has ended.')
  // Online but silent: a minute after the nudge.
  const s=table(face,4)
  s.write(2)
  s.wait(s.r.rules.nudgeAfter!+59)
  assert.equal(s.out(),undefined)
  s.wait(1)
  assert.deepEqual(s.out(),[2])
  const late=s.absence.offer(s.r)!.key
  assert.equal(s.r.act(2,'write:1','🤩'),undefined)
  assert.equal(s.skip(late),false)
})

test('voting: a missing voter casts no vote and keeps the card and its points',()=>{
  const t=table(face,4), match=new Match(2)
  t.write()
  t.r.advance()
  t.absence.fresh()
  t.drop(3)
  for(const [seat,v] of [[1,3],[2,3],[4,1]])assert.equal(t.vote(seat,v),undefined)
  t.wait(30)
  assert.deepEqual(t.out(),[3])
  assert.ok(t.skip() && t.r.advance())
  match.record(t.r)
  assert.deepEqual([...t.r.points()],[[1,1],[2,0],[3,3],[4,0]])
  assert.match(t.r.result(),/^#3 P3 wins!/)
  // Still away: left out from the start, with the score intact.
  t.deal()
  assert.deepEqual(t.r.players.map(p=>p.number),[1,2,4])
  assert.equal(t.absence.missing(t.r).length,0)
  t.write()
  t.r.advance()
  for(const [seat,v] of [[1,2],[2,1],[4,1]])t.vote(seat,v)
  assert.ok(t.r.advance())
  match.record(t.r)
  assert.deepEqual(match.standings().map(s=>[s.seat,s.total,s.place]),[[1,4,1],[3,3,2],[2,1,3],[4,0,4]])
  t.back(3)
  assert.deepEqual(t.r.view(3).score,{points:0,final:false})
  t.r.podium=true
  assert.deepEqual(t.r.view(3).score,{points:0,total:3,place:2,final:true})
})

test('sweep and whisker lines count the votes that were really cast',()=>{
  const play=(votes:number[][])=>{
    const t=table(face,6)
    t.write()
    t.r.advance()
    t.drop(6)
    for(const [seat,v] of votes)assert.equal(t.vote(seat,v),undefined)
    t.wait(30)
    assert.ok(t.skip() && t.r.advance())
    return t.r.result()
  }
  assert.match(play([[1,2],[2,1],[3,2],[4,2],[5,2]]),/Every single vote!/)
  assert.match(play([[1,2],[2,1],[3,2],[4,2],[5,1]]),/By a whisker!/)
  assert.match(play([[1,2],[2,1],[3,2],[4,1],[5,3]]),/tie!/)
})

test('brief, reveal and the next round wait for everyone, or for the host',()=>{
  const t=table(face,4)
  t.r.held=true
  t.drop(2)
  t.wait(30)
  const same=t.r
  assert.ok(t.skip())
  assert.equal(t.r,same)
  assert.equal(t.r.players.length,3)
  t.r.held=false
  t.write()
  t.r.advance()
  t.r.held=true
  t.drop(4)
  assert.equal(t.absence.missing(t.r).length,1,'nobody waits for seat 2 any more')
  t.wait(30)
  assert.ok(t.skip())
  assert.equal(t.r.players.length,3,'a sent answer stays')
  t.r.held=false
  t.vote(1,4)
  t.vote(3,4)
  assert.ok(t.r.advance())
  t.back(4)
  t.drop(4)
  assert.equal(t.absence.canDeal(t.r),false,'a new absence is a new wait')
  t.wait(30)
  assert.ok(t.skip() && t.absence.canDeal(t.r))
  t.deal()
  assert.deepEqual(t.r.players.map(p=>p.number),[1,3])
})

test('Copycats deals again without telling who was odd',()=>{
  for(const size of [4,10])for(const held of [false,true]){
    const t=table(cats,size), odd=t.r.rules.odd!, plain=odd%size+1
    const offers=[odd,plain].map(n=>{
      const s=table(cats,size)
      Object.assign(s.r.rules,{odd})
      s.r.held=held
      if(!held)s.write(n)
      s.drop(n)
      s.wait(30)
      assert.deepEqual(s.out(),[n],'the button never depends on the role')
      const before=s.r
      assert.ok(s.skip())
      // Before anybody has seen a question it is always a new deal, so that tells nothing either.
      assert.equal(s.r!==before,held || n===odd)
      return {s,before,n}
    })
    const {s:{r,...rest},before}=offers[0]
    assert.equal(r.rules.variant,before.rules.variant)
    assert.notEqual(r.rules.question,before.rules.question)
    assert.ok(r.held && r.players.length===size-1 && r.players.some(p=>p.number===r.rules.odd))
    assert.ok(!/copycat|odd|was caught/i.test(r.rules.brief!.join(' ')))
    assert.ok(held || r.rules.brief![0].includes('New secret questions'))
    r.held=false
    assert.ok(r.act(plain,'write:1','Tuna'),'the old question is closed')
    // Back during the new question: no prompt until the next one.
    rest.back(odd)
    assert.ok(r.view(odd).wait && !r.view(odd).prompt)
  }
})

test('Copycats needs three cats, and carries on when the copycat only misses the vote',()=>{
  const t=table(cats,4)
  t.write(1,2)
  t.drop(1,2)
  t.wait(30)
  assert.equal(t.absence.offer(t.r)?.enough,false)
  assert.equal(t.skip(),false)
  t.back(1)
  t.r.act(1,'write:1','Tuna')
  assert.deepEqual(t.out(),[2])

  const v=table(cats,4), odd=v.r.rules.odd!, others=[1,2,3,4].filter(n=>n!==odd)
  v.write()
  v.r.advance()
  others.forEach(n=>assert.equal(v.vote(n,odd),undefined))
  v.drop(odd)
  v.wait(30)
  const round=v.r
  assert.ok(v.skip() && v.r===round && v.r.advance())
  assert.ok(v.r.caught)
  assert.equal(v.r.points().get(odd),0)
  // Three cats can play the next round. Two cannot.
  v.deal()
  v.write()
  v.r.advance()
  v.drop(others[0])
  v.r.held=true
  v.wait(30)
  assert.ok(v.skip())
  assert.equal(v.absence.present(v.seats).length,2)
  while(v.r.pending.length){const {number}=v.r.pending[0];v.r.held=false;v.vote(number,v.r.players.find(p=>p.number!==number)!.number)}
  assert.ok(v.r.advance())
  assert.equal(v.absence.canDeal(v.r),false)
  v.back(odd)
  assert.equal(v.absence.canDeal(v.r),true)
})

test('two players share the win without a pointless vote',()=>{
  for(const game of [face,noise]){
    const t=table(game,3)
    t.write(3)
    t.drop(3)
    t.wait(30)
    assert.ok(t.skip() && t.r.advance())
    t.r.held=true
    assert.ok(t.r.duel)
    t.back(3)
    assert.equal(t.r.duel,false,'a third person can judge')
    t.drop(3)
    t.r.draw()
    assert.ok(t.r.advance())
    assert.deepEqual([...t.r.points()],[[1,2],[2,2]])
    assert.match(t.r.result(),/both win/)
  }
})

test('the next host gets the button, and a press after the return is refused',()=>{
  const room=new Room({...face,maxPlayers:10},face.cast.map(c=>c.name),{action:()=>undefined})
  let now=1e6
  room.clock=()=>now
  for(let i=0;i<4;i++)room.act('phone'+i,{type:'join',i,name:''})
  const absence=new Absence(()=>now), pressed:string[]=[]
  const r=room.round=new RoundState(face.round!,room.seats,1)
  for(let i=1;i<4;i++)room.action('phone'+i,'write:1','🤩')
  room.desk={
    menu:()=>{
      absence.look(room.seats)
      const offer=absence.offer(r)
      return {screen:offer?.key ?? '',skip:offer?.enough?{label:'Go without',sure:'Really go on?'}:undefined}
    },
    press:button=>{pressed.push(button);absence.skip(r,absence.offer(r)!.key)}
  }
  const menu=(i:number)=>room.view('phone'+i).host
  assert.ok(!menu(0)!.skip)
  room.presence('phone0',false)
  now+=30000
  assert.equal(menu(0),undefined)
  const {id,skip}=menu(1)!
  assert.ok(skip)
  assert.ok(room.press('phone2','skip',id))
  now+=600
  room.presence('phone0',true)
  assert.ok(room.press('phone1','skip',id))
  assert.ok(menu(0) && !menu(0)!.skip)
  room.presence('phone0',false)
  now+=30000
  const next=menu(1)!.id
  now+=600
  assert.equal(room.press('phone1','skip',next),undefined)
  assert.ok(room.press('phone1','skip',next),'only once')
  assert.deepEqual(pressed,['skip'])
  assert.ok(r.ready)
  assert.ok(!JSON.stringify(room.view('phone1').seats).includes('lost'))
})

test('a match can start without a sleeping phone, which joins the next question',()=>{
  const t=table(face,4)
  t.drop(4)
  t.absence.begin(t.seats)
  t.r=new RoundState(face.round!,t.absence.present(t.seats),1,1,t.seats)
  assert.deepEqual(t.r.players.map(p=>p.number),[1,2,3])
  assert.deepEqual(t.absence.missing(t.r),[])
  t.write()
  assert.ok(t.r.ready)
  t.back(4)
  assert.ok(t.r.view(4).wait)
  t.r.advance()
  for(const n of [1,2,3])t.vote(n,n%3+1)
  assert.ok(t.r.excused.has(4),'nobody waits for a late vote')
  assert.ok(t.r.advance())
  t.deal()
  assert.equal(t.r.players.length,4)
  // Pressing start again forgets who was asleep the last time.
  t.absence.begin(t.seats)
  assert.equal(t.absence.present(t.seats).length,4)
})
