import test from 'node:test'
import assert from 'node:assert/strict'
import {StepRound} from '../core/StepRound'
import {music} from '../games/wild-cards/audio/music'
import {effects} from '../games/wild-cards/audio/cues'
import type {Beat} from '../core/audio'
import {prompts} from '../games/wild-cards/prompts'
import {round} from '../games/wild-cards/round'
import type {Hand} from '../games/wild-cards/cards'

function deal(n:number,turn:number){
  const players=Array.from({length:n},(_,i)=>({number:i+1,name:'Player '+i,online:true,local:false,i}))
  const r=new StepRound(round,players,1,turn)
  let now=0
  r.clock=()=>now
  const act=(seat:number,value:unknown,index=r.index)=>r.act(seat,'step:1:'+index,value)
  return {r,act,draft:(seat:number,value:unknown)=>r.act(seat,'draft:1:'+r.index,value),
    hand:(seat:number)=>(r.view(seat).step!.prompt as Hand).cards,
    ballot:(seat:number)=>r.view(seat).step!.prompt as {question:string; options:string[]; mine?:number},
    /** The phones open, as they do once the TV has shown the cards. */
    open(){r.held=false;r.startTimer()},
    late(){now+=1e6;assert.ok(r.expire())}}
}

test('every private prompt has two different writers, and a Flip keeps the pair anonymous',()=>{
  for(let n=3;n<=10;n++){
    const {r,act,hand,ballot,open}=deal(n,2)
    const questions=new Map<string,number[]>()
    for(const {number} of r.players){
      const cards=hand(number)
      assert.equal(cards.length,2)
      for(const card of cards){
        assert.deepEqual(Object.keys(card),['question','hint'],'the second question stays on the TV')
        assert.ok(!card.question.includes('{name}'))
        questions.set(card.question,[...(questions.get(card.question) ?? []),number])
      }
    }
    for(const {number} of r.players) assert.equal(act(number,[number+'-0',number+'-1']),undefined)
    assert.equal(questions.size,n)
    assert.ok(r.advance())
    assert.equal(r.rules.play.length,1+2*n)
    let before:string[]=[]
    for(let i=0;i<2*n;i++){
      assert.equal(r.index,i+1)
      assert.ok(r.held && r.players.every(p=>r.view(p.number).wait),'the TV shows the cards first')
      open()
      const voters=r.crowd.map(p=>p.number), writers=r.players.map(p=>p.number).filter(seat=>!voters.includes(seat))
      const {question,options}=ballot(voters[0])
      assert.equal(writers.length,2)
      assert.deepEqual(new Set(options.map(text=>Number(text.split('-')[0]))),new Set(writers))
      if(i%2===0) assert.deepEqual(new Set(writers),new Set(questions.get(question)))
      else {
        assert.match(question,/^Flip! /)
        assert.deepEqual(options,before,'both answers keep their places')
      }
      before=options
      for(const seat of writers){
        assert.equal(r.view(seat).step,undefined)
        assert.equal(r.view(seat).seconds,12)
        assert.ok(act(seat,1))
      }
      for(const seat of voters){
        assert.deepEqual(ballot(seat),{question,options},'nobody learns who wrote what')
        assert.ok(act(seat,0,i))
        for(const bad of [2,-1,.5,'0',options[0]]) assert.ok(act(seat,bad))
        assert.equal(act(seat,i%2),undefined)
      }
      assert.ok(r.advance())
      // Names and votes come once per pair, after the Flip.
      assert.equal(r.revealing,i%2===1)
      if(r.revealing) assert.ok(r.advance())
    }
    assert.equal(r.phase,'result')
    assert.ok(r.held && r.view(1).wait,'the TV holds back the scores')
    assert.deepEqual([...r.points().values()],Array(n).fill(100))
  }
})

test('a draft survives a reload privately, gaps are filled, and missing a vote never forfeits later ones',()=>{
  const {r,act,draft,open,late,ballot}=deal(3,1), written=r.rules.play[0]
  open()
  assert.ok(act(1,['Grandma’s goose','']),'a half-empty hand cannot be sent')
  assert.ok(draft(1,['Grandma’s goose']) && draft(1,['see 192.168.0.1','']))
  assert.equal(draft(1,['Grandma’s goose','']),undefined)
  assert.deepEqual(r.view(1).step!.saved,['Grandma’s goose',''])
  assert.ok(!('saved' in r.view(2).step!))
  assert.equal(draft(2,['One','Two']),undefined)
  late()
  const answers=r.answers<string[]>(written)
  assert.equal(answers.get(1)![0],'Grandma’s goose')
  assert.ok(answers.get(1)![1])
  assert.deepEqual(answers.get(2),['One','Two'])
  assert.deepEqual([1,2,3].map(seat=>r.standIn(written,seat)),[true,false,true],'only made-up cards are marked')
  assert.ok(r.view(1).auto && r.view(2).kept)
  assert.ok(r.advance())
  open()
  const [judge]=r.pending, line=ballot(judge.number).options[0]
  const winner=[...answers].find(([,lines])=>lines.includes(line))![0]
  assert.equal(act(judge.number,0),undefined)
  assert.ok(r.advance())
  for(let guard=0;r.phase!=='result';guard++){
    assert.ok(guard<20)
    if(!r.revealing){
      open()
      late()
      assert.equal(r.excused.size,0)
    }
    assert.ok(r.advance())
  }
  assert.equal(r.points().get(winner),100)
  assert.ok(r.result().includes(r.name(winner)))
})

test('the finale leaves out your own card, tells equal cards apart and uses only submitted votes',()=>{
  const {r,act,open,late,ballot}=deal(10,3)
  for(const {number} of r.players) assert.equal(act(number,['A potato']),undefined)
  assert.ok(r.advance())
  open()
  assert.equal(r.crowd.length,10)
  for(const {number} of r.players){
    const {options,mine}=ballot(number)
    assert.equal(options.length,10)
    assert.equal(r.order[mine!],number)
    assert.ok(act(number,mine))
  }
  assert.equal(act(r.order[1],0),undefined)
  late()
  assert.ok(r.advance())
  assert.equal(r.points().get(r.order[0]),200)
  assert.equal([...r.points().values()].reduce((a,b)=>a+b),200)
})

test('Flip writes for somebody who left without an answer, and nobody else starts over',()=>{
  const {r,act,open}=deal(5,1)
  open()
  for(const seat of [1,2,3,4]) assert.equal(act(seat,['Mine '+seat,'Yours '+seat]),undefined)
  r.players[4].online=false
  assert.ok(r.canLose([r.players[4]],4) && r.excuse([r.players[4]]) && r.ready)
  assert.ok(r.advance())
  let matchups=0
  for(let guard=0;r.phase!=='result';guard++){
    assert.ok(guard<20)
    if(!r.revealing){
      matchups++
      open()
      for(const {number} of [...r.crowd]){
        const {options}=r.view(number).step!.prompt as {options:string[]}
        assert.ok(options.length===2 && options.every(Boolean))
        assert.equal(act(number,0),undefined)
      }
    }
    assert.ok(r.advance())
  }
  assert.equal(matchups,5)
  assert.ok(!r.points().has(5))
})

test('every prompt has a distinct flip and hint, and a ten-player match never repeats a card',()=>{
  assert.ok(prompts.length>=120)
  assert.equal(new Set(prompts.flatMap(p=>[p.question,p.flip])).size,prompts.length*2)
  for(const p of prompts)assert.ok(p.hint.trim() && !p.flip.includes('{name}'))
  for(let i=0;i<16;i++){
    const seen=new Set<string>()
    for(const turn of [1,2,3]){
      const {r,hand}=deal(10,turn)
      for(const {number} of r.players) for(const card of hand(number)) seen.add(card.hint)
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
