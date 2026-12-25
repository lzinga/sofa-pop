import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import type { Beat } from '../core/audio'
import { lobby, music } from '../games/noise-complaint/audio/music'
import { beatTimes, breath } from '../games/noise-complaint/player'
import { round } from '../games/noise-complaint/round'
import { dealPalette, readPalette, readPrompt, scenes, sounds } from '../games/noise-complaint/sounds'

const seats=Array.from({length:10},(_,i)=>i+1)

const clips=path.join(__dirname,'../games/noise-complaint/audio/ui')

test('every sound has a unique id, name and icon, and a small clip',()=>{
  for(const key of ['id','name','emoji'] as const)assert.equal(new Set(sounds.map(s=>s[key])).size,sounds.length,key)
  assert.ok(sounds.length>=140)
  for(const kind of ['animal','people','thing'])assert.ok(sounds.filter(s=>s.kind===kind).length>=20,kind)
  let total=0
  for(const {id,name} of sounds){
    assert.ok(name.length<=24 && name.includes(' ') && name.split(/[ -]/).every(word=>word.length<=8),name)
    const {size}=fs.statSync(path.join(clips,id+'.mp3'))
    assert.ok(size>1500 && size<20*1024,id+' is '+size+' bytes')
    total+=size
  }
  assert.ok(total<2*1024*1024,'library is '+total+' bytes')
  assert.deepEqual(fs.readdirSync(clips).filter(f=>!f.startsWith('noise-complaint-')).sort(),sounds.map(s=>s.id+'.mp3').sort())
})

test('the music never schedules a bad note, and leaves room for the stories',()=>{
  for(const track of music){
    const beat=60/track.bpm, count:Record<string,number>={}
    const voices=['bass','vibes','ep','tick',...track.instruments.map(i=>i.id)]
    for(const phase of ['lobby','write','vote','result'] as const)for(const progress of [0,.3,.7,1])for(const choice of [0,1,2]){
      let now=0
      const last:Record<string,number>={}
      const check=(t:number,...rest:number[])=>assert.ok([t,...rest].every(Number.isFinite) && t>=now-1e-9 && rest.every(v=>v>0),track.name+' '+phase)
      // Tone throws if a single-voice drum starts at or before its last hit.
      const hit=(drum:string)=>(t:number,level:number)=>{check(t,level);assert.ok(t>(last[drum]??-1),drum+' order');last[drum]=t}
      const band=(step:number):Beat=>({phase,progress,step,beat,cycle,pick:v=>v[choice%v.length],drum:hit('drum'),brush:hit('brush'),
        fx:(_,t,d,v)=>check(t,d,v),
        note:(id,n,t,d,v=1)=>{assert.ok(voices.includes(id),id);check(t,n,d,v);assert.ok(n<=100 && v<=1);count[phase]=(count[phase]??0)+1}})
      const cycle={air:0,turn:0}
      for(let step=0;step<384;step++){now=step*beat;track.play(band(step),now)}
      if(progress===1){
        const before={...count}
        for(const event of ['join','write','ready','vote','lobby','result'] as const)track.event!(band(0),now,event)
        track.intro(band(0),now)
        Object.assign(count,before)
      }
    }
    if(track===lobby)for(const phase of ['write','vote'])assert.ok(count[phase]*4<count.lobby,phase+' is too busy')
  }
})

test('every hand mixes all kinds, has three weird sounds and never repeats one within a match',()=>{
  const hands=Array.from({length:80},dealPalette), used=new Set<string>()
  hands.forEach((hand,i)=>{
    assert.equal(hand.length,8)
    assert.equal(hand.filter(s=>s.weird).length,3)
    for(const kind of ['animal','people','thing'])assert.ok(hand.filter(s=>s.kind===kind).length>=2,kind)
    // Any four rounds in a row, wherever the match starts.
    const match=hands.slice(i,i+4).flat()
    assert.equal(new Set(match).size,match.length,'match from hand '+i)
    if(i<24)hand.forEach(s=>used.add(s.id))
  })
  assert.equal(used.size,sounds.length,'24 hands use the whole library')
})

test('the TV and phones read one palette, and only the secret sound makes a story valid',()=>{
  const {variant,prompt}=round.create(seats,1)
  const palette=readPalette(variant)
  assert.equal(palette.map(s=>s.id).join('.'),variant)
  assert.equal(new Set(seats.slice(0,8).map(prompt)).size,8)
  for(const seat of seats){
    const {slot}=readPrompt(prompt(seat))!
    const other=String((slot+1)%8)
    assert.ok(round.valid(other+slot+other+other,prompt(seat),variant))
    assert.ok(round.valid(String(slot).repeat(4),prompt(seat)))
    for(const bad of [other.repeat(4),'',slot+other,String(slot).repeat(5),slot+'89x','8'+slot+'00',' '+slot+'00',slot+'000\n'])
      assert.equal(round.valid(bad,prompt(seat),variant),false,JSON.stringify(bad))
  }
  assert.equal(round.valid('0000','Not a prompt'),false)
})

test('each round of a match has its own goal, and it never changes what counts as a story',()=>{
  const rules=Array.from({length:8},(_,i)=>round.create(seats,i+1))
  assert.equal(new Set(rules.slice(0,4).map(r=>r.question)).size,4)
  assert.equal(new Set(rules.slice(0,4).map(r=>r.coach)).size,4)
  rules.forEach((r,i)=>{
    assert.ok(r.question.includes(r.title) && r.reveal.includes(r.title),'the vote and the result name the prompt')
    assert.ok(!r.tease!.includes(r.title))
    assert.equal(r.coach,rules[i%4].coach)
    assert.ok(r.question.length<=80,r.question)
    assert.match(r.brief!.join(),/secret sound/)
    assert.match(r.coach!,/secret sound/)
    const {slot}=readPrompt(r.prompt(3))!
    assert.ok(round.valid(String(slot).repeat(4),r.prompt(3),r.variant))
  })
  for(const [i,word] of [[1,/surprise ending/],[2,/dramatic/],[3,/nail/i]] as const)
    for(const text of [rules[i].brief![0],rules[i].coach!,rules[i].question]) assert.match(text,word)
})

test('only the last beat waits, and only when asked',()=>{
  assert.deepEqual(beatTimes(4),[0,1000,2000,3000])
  assert.deepEqual(beatTimes(4,breath),[0,1000,2000,3700])
  assert.deepEqual(beatTimes(1,breath),[0])
})

test('scenes do not repeat until all have been used',()=>{
  const fresh=Array.from({length:scenes.length*2},()=>round.create([1,2,3],1).title)
  // The deck may be mid-way after the earlier test, so allow one shuffle boundary.
  for(let i=1;i<fresh.length;i++)assert.ok(!fresh.slice(Math.max(0,i-3),i).includes(fresh[i]))
  assert.equal(new Set(fresh).size,scenes.length)
  assert.equal(new Set(scenes).size,scenes.length)
  for(const scene of scenes)assert.ok(scene.length<50 && !/[“”\n]/.test(scene),scene)
})
