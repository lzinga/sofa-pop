import assert from 'node:assert/strict'
import test from 'node:test'
import { StepRound } from '../core/StepRound'
import { phrases } from '../games/sketchy-business/prompts'
import { list, round, titleLimit } from '../games/sketchy-business/round'
import type { Choice } from '../core/steps/choice'

const page='[[1,10,10,15,12]]'
function table(size:number,draw=(seat:number)=>true) {
  const seats=Array.from({length:size},(_,i)=>({i,number:i+1,name:'P'+(i+1),online:true,local:false}))
  const r=new StepRound(round,seats,1)
  let now=0
  r.clock=()=>now
  const real=new Map(seats.map(p=>[p.number,(r.view(p.number).step!.prompt as {question:string}).question.replace('Draw: ','')]))
  const send=(seat:number,value:unknown)=>r.act(seat,'step:1:'+r.index,value)
  for(const p of seats) if(draw(p.number)) assert.equal(send(p.number,page),undefined)
  const next=()=>{r.advance();r.held=r.revealing}
  /** The one player who is not writing or picking. */
  const artist=()=>seats.find(p=>!r.crowd.includes(p))!.number
  const choice=(seat:number)=>r.view(seat).step!.prompt as Choice
  return {r,seats,real,send,next,artist,choice,late(){r.startTimer();now+=1e6;r.expire()}}
}

test('every phrase is short, unique and has three different decoys',()=>{
  assert.ok(phrases.length>=60)
  const all=phrases.flatMap(p=>[p.real,...p.decoys])
  assert.equal(new Set(all).size,all.length)
  for(const p of phrases) {
    assert.equal(p.decoys.length,3,p.real)
    for(const text of [p.real,...p.decoys]) assert.ok(text.length>5 && text.length<=titleLimit && /^[a-z0-9 ,']+$/.test(text),text)
  }
})

test('points: two for the truth, one per fooled player, one to the artist per right guess',()=>{
  const t=table(4)
  t.next()
  const artist=t.artist(), [a,b,c]=t.r.crowd.map(p=>p.number)
  t.send(a,'Alpha fake');t.send(b,'Beta fake');t.send(c,'Gamma fake')
  t.next()
  const truth=t.choice(a).options.find(o=>o.toLowerCase()===t.real.get(artist))!
  assert.ok(truth)
  assert.equal(t.send(a,'Alpha fake'),'Please check your answer.','not your own')
  assert.equal(t.choice(a).options[t.choice(a).mine!],'Alpha fake')
  assert.equal(t.send(a,truth),undefined)
  assert.equal(t.send(b,'Alpha fake'),undefined)
  assert.equal(t.send(c,'Alpha fake'),undefined)
  const points=t.r.points()
  assert.deepEqual([artist,a,b,c].map(n=>points.get(n)),[1,4,0,0])
})

test('the real title is refused, however it is typed, and twins share one line',()=>{
  const t=table(4)
  t.next()
  const truth=t.real.get(t.artist())!, [a,b,c]=t.r.crowd.map(p=>p.number)
  for(const text of [truth,truth.toUpperCase(),truth+'!',truth.replace(/^a /,'the ')].filter(s=>s.length<=titleLimit))
    assert.match(t.send(a,text)!,/real title/)
  t.send(a,'Same idea');t.send(b,'the same idea.');t.send(c,'Other')
  t.next()
  const {options}=t.choice(c)
  assert.equal(options.filter(o=>/same idea/i.test(o)).length,1)
  assert.equal(t.choice(a).mine,t.choice(b).mine)
  t.send(c,options.find(o=>/same idea/i.test(o)))
  assert.deepEqual([a,b].map(n=>t.r.points().get(n)),[1,1],'both authors score')
  assert.ok(options.every(o=>o[0]===o[0].toUpperCase() && !o.endsWith('.')),'the style gives nothing away')
})

test('decoys fill a short list, even if nobody wrote a fake',()=>{
  const p=phrases[0]
  assert.equal(list(p,new Map()).length,4)
  assert.equal(list(p,new Map([[1,'One'],[2,'Two']])).length,5)
  assert.equal(list(p,new Map(Array.from({length:7},(_,i)=>[i+1,'Fake '+i]))).length,8)
  assert.equal(list(p,new Map([[1,p.decoys[0]]])).filter(t=>t.text.toLowerCase()===p.decoys[0]).length,1)
})

test('a blank page becomes a scribble, and a missing artist has no turn',()=>{
  const t=table(3,seat=>seat!==2)
  t.late()
  assert.ok(t.r.view(2).auto)
  assert.equal(t.r.answers(t.r.current).size,3)
  const gone=table(4,seat=>seat!==4)
  gone.seats[3].online=false
  gone.r.excuse([gone.seats[3]])
  const artists=new Set<number>()
  for(gone.next();gone.r.phase!=='result';gone.next()) if(!gone.r.revealing) {
    const others=[1,2,3].filter(n=>!gone.r.crowd.some(p=>p.number===n))
    others.forEach(n=>artists.add(n))
    gone.late()
  }
  assert.deepEqual([...artists].sort(),[1,2,3])
})

test('a fake needs letters or digits, so symbols never share a line',()=>{
  const t=table(3)
  t.next()
  const [a]=t.r.crowd.map(p=>p.number)
  for(const text of ['🎉🎉','?!','...']) assert.match(t.send(a,text)!,/letters/)
  assert.equal(t.send(a,'Кот 🎉'),undefined)
})

test('nobody shares a secret phrase, even when the deck runs out',()=>{
  for(let i=0;i<400;i++) assert.equal(new Set(table(7).real.values()).size,7)
})

test('going without an artist keeps what they drew',()=>{
  const t=table(4,seat=>seat!==4)
  assert.equal(t.r.act(4,'draft:1:0',page),undefined)
  t.seats[3].online=false
  t.r.excuse([t.seats[3]])
  assert.ok(t.r.ready)
  assert.equal(t.r.answers(t.r.current).get(4),page)
})

test('small tables play more rounds',()=>{
  assert.deepEqual([3,4,5,6,7,8].map(round.rounds!),[3,3,2,2,1,1])
})
