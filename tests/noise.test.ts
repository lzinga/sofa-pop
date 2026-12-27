import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import type { Beat } from '../core/audio'
import { lobby, music } from '../games/noise-complaint/audio/music'
import { beatTimes, breath } from '../games/noise-complaint/player'
import { round, twists } from '../games/noise-complaint/round'
import { StepRound } from '../core/StepRound'
import type { Choice } from '../core/steps/choice'
import type { Studio } from '../games/noise-complaint/story'
import { dealPalette, scenes, soundOf, sounds } from '../games/noise-complaint/sounds'

function deal(size:number,turn=1) {
  const r=new StepRound(round,Array.from({length:size},(_,i)=>({i,number:i+1,name:'P'+(i+1),online:true,local:false})),turn)
  let now=0
  r.clock=()=>now
  const act=(seat:number,value:unknown,kind='step')=>r.act(seat,kind+':'+r.id+':'+r.index,value)
  return {r,act,studio:(seat:number)=>r.view(seat).step!.prompt as Studio,
    open(){r.held=false;r.startTimer()},
    late(){now+=1e6;assert.ok(r.expire())}}
}

const clips=path.join(__dirname,'../games/noise-complaint/audio/ui')

test('every sound has a unique id and name, and a small clip',()=>{
  for(const key of ['id','name'] as const)assert.equal(new Set(sounds.map(s=>s[key])).size,sounds.length,key)
  assert.ok(sounds.length>=140)
  for(const kind of ['animal','people','thing']){
    const clips=sounds.filter(s=>s.kind===kind)
    assert.ok(clips.filter(s=>!s.weird).length>=20,kind)
    assert.ok(clips.filter(s=>s.weird).length>=10,kind)
  }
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

test('the game has no emoji. Its pictures are drawn',()=>{
  const folder=path.join(__dirname,'../games/noise-complaint')
  for(const file of fs.readdirSync(folder,{recursive:true}) as string[])
    if(/\.(tsx?|json|scss)$/.test(file)) assert.doesNotMatch(fs.readFileSync(path.join(folder,file),'utf8'),/\p{Extended_Pictographic}/u,file)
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

test('every hand mixes all kinds and has three weird sounds',()=>{
  const hands=Array.from({length:80},dealPalette), used=new Set<string>()
  hands.forEach((hand,i)=>{
    assert.equal(hand.length,8)
    assert.equal(hand.filter(s=>s.weird).length,3)
    for(const kind of ['animal','people','thing'])assert.ok(hand.filter(s=>s.kind===kind).length>=2,kind)
    if(i<24)hand.forEach(s=>used.add(s.id))
  })
  assert.equal(used.size,sounds.length,'24 hands use the whole library')
})

test('only the last beat waits, and only when asked',()=>{
  assert.deepEqual(beatTimes(3),[0,1000,2000])
  assert.deepEqual(beatTimes(3,breath),[0,1000,2700])
  assert.deepEqual(beatTimes(1,breath),[0])
})

test('each seat has eight private sounds without overlap even across deck resets',()=>{
  for(let n=1;n<=60;n++){
    const {r,studio}=deal(10,n)
    const all=r.players.flatMap(({number})=>{
      const {scene,pads}=studio(number)
      assert.equal(scene,r.rules.title)
      assert.ok(pads.length===8 && pads.every(id=>soundOf(id)))
      return pads
    })
    assert.equal(new Set(all).size,80)
  }
})

test('three different sounds of your own in any order make a story',()=>{
  const {r,act,studio}=deal(3), [a,b,c]=studio(1).pads, theirs=studio(2).pads[0]
  for(const bad of [[a,a,b],[a,b],[a,b,c,a],[a,b,''],[a,b,theirs],[a,b,'nothing'],a+b+c,null,undefined])
    assert.ok(act(1,bad),JSON.stringify(bad))
  assert.equal(act(1,[c,a,b]),undefined)
  assert.deepEqual(r.answers(r.rules.play[0]).get(1),[c,a,b])
})

test('sound drafts are private, survive a reload, and expiry fills only the gaps',()=>{
  const {r,act,studio,open,late}=deal(4), told=r.rules.play[0], pads=[1,2,3,4].map(n=>studio(n).pads)
  const [a,b,c,d]=pads[0]
  open()
  for(const bad of [[a,a,''],[a,b],['','',pads[1][0]],'junk']) assert.ok(act(1,bad,'draft'))
  assert.equal(act(1,[a,b,c],'draft'),undefined)
  assert.equal(act(1,['',d,''],'draft'),undefined,'a cleared beat replaces an earlier draft')
  assert.deepEqual(r.view(1).step!.saved,['',d,''])
  assert.ok(!JSON.stringify(r.view(2)).includes('saved'))
  assert.equal(act(2,pads[1].slice(0,3),'draft'),undefined)
  assert.ok(!r.progress.size)
  late()
  const answers=r.answers<string[]>(told)
  assert.equal(answers.get(1)![1],d)
  assert.deepEqual(answers.get(2),pads[1].slice(0,3))
  for(const [seat,story] of answers){
    assert.equal(new Set(story).size,3)
    assert.ok(story.every(id=>pads[seat-1].includes(id)))
  }
  assert.deepEqual([1,2,3,4].map(seat=>r.standIn(told,seat)),[true,false,true,true])
  // Nobody votes either.
  assert.ok(r.advance())
  open()
  late()
  assert.ok(r.advance())
  assert.match(r.result(),/No votes/)
  assert.ok([...r.points().values()].every(n=>n===0))
})

test('each round of a match has its own goal, and it never changes what counts as a story',()=>{
  assert.equal(new Set(twists.flatMap(t=>[t.question,t.coach,t.suspense])).size,12)
  for(let n=1;n<=8;n++){
    const {r,act,studio,open}=deal(4,n), [told,vote]=r.rules.play, twist=twists[(n-1)%4], {title}=r.rules
    const question=vote.cards!.question!
    assert.ok(question.startsWith(twist.question) && question.includes(title) && question.length<=80,question)
    assert.ok(told.coach!.startsWith(twist.coach) && r.rules.footnote!.includes(title) && r.rules.suspense===twist.suspense)
    assert.ok(!vote.title!.includes(title),'the sign says it')
    assert.ok(told.aside!('Sam').includes('Sam'))
    assert.ok([...r.rules.brief,...r.rules.recap!].every(line=>line.length<=95))
    open()
    for(const {number} of r.players) assert.equal(act(number,studio(number).pads.slice(0,3)),undefined)
    assert.ok(r.advance() && r.held,'the TV plays the stories first')
    open()
    const ballot=r.view(1).step!.prompt as Choice
    assert.equal(ballot.question,question)
    assert.deepEqual(ballot.options,['Story 1','Story 2','Story 3','Story 4'],'nobody learns whose story it is')
    assert.equal(r.order[ballot.mine!],1)
  }
  for(const [i,word] of [[1,/surprise ending/],[2,/dramatic/],[3,/nail/i]] as const)
    for(const text of [twists[i].brief,twists[i].coach,twists[i].question]) assert.match(text,word)
})

test('only small tables get an encore after the show',()=>{
  assert.deepEqual([3,6,7,10].map(n=>deal(n).r.rules.encore),[true,true,false,false])
})

test('scenes do not repeat until all have been used',()=>{
  const fresh=Array.from({length:scenes.length*2},()=>deal(3).r.rules.title)
  // The deck may be mid-way after the earlier test, so allow one shuffle boundary.
  for(let i=1;i<fresh.length;i++)assert.ok(!fresh.slice(Math.max(0,i-3),i).includes(fresh[i]))
  assert.equal(new Set(fresh).size,scenes.length)
  assert.equal(new Set(scenes).size,scenes.length)
  for(const scene of scenes)assert.ok(scene.length<50 && !/[“”\n]/.test(scene),scene)
})
