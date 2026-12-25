import test from 'node:test'
import assert from 'node:assert/strict'
import {RoundState} from '../core/RoundState'
import {music} from '../games/wild-cards/audio/music'
import {effects} from '../games/wild-cards/audio/cues'
import type {Beat} from '../core/audio'
import {prompts} from '../games/wild-cards/prompts'
import {round} from '../games/wild-cards/round'

function deal(n:number,turn:number){
  const players=Array.from({length:n},(_,i)=>({number:i+1,name:'Player '+i,online:true,local:false,i}))
  return new RoundState(round,players,1,turn)
}

test('every private prompt has two different writers, and a Flip keeps the pair anonymous',()=>{
  for(let n=3;n<=10;n++){
    const r=deal(n,2)
    const questions=new Map<string,number[]>()
    for(const {number} of r.players){
      const hand=JSON.parse(r.view(number).prompt)
      assert.equal(hand.length,2)
      for(const {question,flip} of hand){
        assert.equal(flip,undefined)
        assert.ok(!question.includes('{name}'))
        questions.set(question,[...(questions.get(question) ?? []),number])
      }
      assert.equal(r.act(number,'write:1',JSON.stringify(hand.map((_:unknown,i:number)=>number+'-'+i))),undefined)
    }
    assert.equal(questions.size,n)
    assert.ok(r.advance())
    assert.equal(r.ballots.length,2*n)
    for(let i=0;i<2*n;i++){
      const ballot=r.ballot!
      const writers=ballot.options.map(o=>o.seat)
      assert.equal(new Set(writers).size,2)
      if(i%2===0)assert.deepEqual(new Set(writers),new Set(questions.get(ballot.question)))
      else assert.deepEqual(ballot.options,r.ballots[i-1].options)
      r.startTimer()
      const action='vote:1:'+i
      for(const seat of writers){
        assert.equal(r.view(seat).options,undefined)
        assert.equal(r.view(seat).seconds,12)
        assert.ok(r.act(seat,action,1))
      }
      for(const {number} of r.crowd){
        const view=r.view(number)
        assert.equal(view.choices,undefined)
        assert.deepEqual(view.options,ballot.options.map(o=>o.text))
        assert.ok(r.act(number,'vote:1:'+(i-1),1))
        assert.ok(r.act(number,action,3))
        assert.equal(r.act(number,action,i%2+1),undefined)
      }
      assert.ok(r.advance())
    }
    assert.equal(r.phase,'result')
    assert.deepEqual([...r.points().values()],Array(n).fill(100))
  }
})

test('a draft survives remount privately, and missing a vote never forfeits later ballots',()=>{
  const r=deal(3,1)
  let now=0
  r.clock=()=>now
  r.startTimer()
  assert.equal(r.act(1,'draft:1','["Grandma’s goose",""]'),undefined)
  assert.equal(r.view(1).saved,'["Grandma’s goose",""]')
  assert.equal(r.view(2).saved,undefined)
  now=60000
  assert.ok(r.expire())
  const hand=JSON.parse(r.entries.get(1)!)
  assert.equal(hand[0],'Grandma’s goose')
  assert.ok(hand[1])
  assert.ok(r.advance())
  const winner=r.ballot!.options[0].seat
  assert.equal(r.act(r.pending[0].number,'vote:1:0',1),undefined)
  assert.ok(r.advance())
  while(r.ballot){
    r.startTimer()
    now+=12000
    assert.ok(r.expire())
    assert.equal(r.excused.size,0)
    assert.ok(r.advance())
  }
  assert.equal(r.points().get(winner),100)
  assert.ok(r.result().includes(r.name(winner)))
})

test('finale excludes self by position and uses only submitted votes',()=>{
  const r=deal(10,3)
  let now=0
  r.clock=()=>now
  for(const {number} of r.players)assert.equal(r.act(number,'write:1','["A potato"]'),undefined)
  assert.ok(r.advance())
  r.startTimer()
  for(const {number} of r.players){
    const index=r.view(number).ownIndex!
    assert.equal(r.ballot!.options[index].seat,number)
    assert.ok(r.act(number,'vote:1:0',index+1))
  }
  const winner=r.ballot!.options[0].seat
  assert.equal(r.act(r.ballot!.options[1].seat,'vote:1:0',1),undefined)
  now=25000
  assert.ok(r.expire())
  assert.ok(r.advance())
  assert.equal(r.points().get(winner),200)
})

test('every prompt has a distinct flip and hint, and a ten-player match never repeats a card',()=>{
  assert.ok(prompts.length>=120)
  assert.equal(new Set(prompts.flatMap(p=>[p.question,p.flip])).size,prompts.length*2)
  for(const p of prompts)assert.ok(p.hint.trim() && !p.flip.includes('{name}'))
  for(let i=0;i<16;i++){
    const seen=new Set<string>()
    for(const turn of [1,2,3]){
      const r=deal(10,turn)
      for(const seat of r.players){
        for(const card of JSON.parse(r.rules.prompt(seat.number)))seen.add(card.hint)
      }
    }
    assert.equal(seen.size,21)
  }
})

test('music leaves room to write and builds with the votes, with short action cues',()=>{
  const [title,table]=music
  const parts=(phase:Beat['phase'],progress:number)=>{
    const notes:string[]=[]
    const band:Beat={phase,progress,beat:60/table.bpm,step:0,cycle:{air:0,turn:0},
      note:id=>notes.push(id),pick:a=>a[0],brush(){},drum(){},fx(){}}
    for(let i=0;i<32;i++){
      band.step=i
      table.play(band,i*band.beat)
    }
    return notes
  }
  assert.notEqual(title.bpm,table.bpm)
  assert.ok(!parts('write',0).includes('horn'))
  assert.ok(parts('write',.8).length>parts('write',0).length)
  assert.ok(parts('vote',0).includes('guitar'))
  assert.ok(parts('result',1).includes('horn'))
  for(const event of ['sent','reveal','allIn','voted','page'] as const){
    const cue=effects[event]
    assert.ok(cue && 'notes' in cue && cue.notes.length)
  }
})
