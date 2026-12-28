import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test, { mock } from 'node:test'
import { Announcer, rest, slug, type Line } from '../core/Announcer'
import { StepRound } from '../core/StepRound'
import { advance, face, send, vote } from './faces'
import type { Seat } from '../core/net/room'
import { games } from '../src/catalog'
import { voicePacks } from '../src/recordings'

const settle=async()=>{for(let i=0;i<12;i++) await Promise.resolve()}
/** A pretend speaker and clock. Every clip lasts exactly as long as it says. */
function studio(lines:Line[],missing:string[]=[],slow=0) {
  mock.timers.reset()
  mock.timers.enable({apis:['setTimeout','Date'],now:1e9})
  const log:string[]=[], playing=new Set<string>()
  let most=0, ducked=false
  const voice=new Announcer(lines,{
    async load(id) {
      if(slow) await new Promise(done=>setTimeout(done,slow*1000))
      if(missing.includes(id)) return
      return ()=>{
        log.push(id)
        playing.add(id)
        most=Math.max(most,playing.size)
        let done=()=>{}
        const over=new Promise<void>(d=>{done=d})
        const end=()=>{playing.delete(id);done()}
        setTimeout(end,lines.find(l=>l.id===id)!.seconds*1000)
        return {over,stop:end}
      }
    },
    duck:on=>{ducked=on}
  },()=>0)
  return {voice,log,playing,get most(){return most},get ducked(){return ducked},
    async wait(seconds:number){await settle();for(let i=0;i<seconds*10;i++){mock.timers.tick(100);await settle()}}}
}
const pool=(name:string,n:number,seconds=2):Line[]=>Array.from({length:n},(_,i)=>({id:name+'-'+(i+1),seconds}))

test('deadline speech never queues, overlaps a host or survives mute and extensions',async()=>{
  const s=studio(pool('cats-a',1))
  let calls=0, stops=0
  const warn=()=>s.voice.warn(()=>{
    calls++
    let end=()=>{}
    const over=new Promise<void>(done=>{end=done})
    setTimeout(end,900)
    return {over,stop(){stops++;end()}}
  })
  try{
    s.voice.say('cats','a')
    assert.equal(warn(),false)
    await s.wait(3)
    assert.equal(calls,0)
    assert.ok(warn())
    assert.ok(s.ducked)
    assert.equal(warn(),false)
    s.voice.cancelWarning()
    assert.equal(stops,1)
    assert.ok(!s.ducked)
    assert.ok(warn())
    s.voice.on=false
    assert.equal(stops,2)
    assert.equal(warn(),false)
    s.voice.on=true
    assert.ok(warn())
    await s.wait(1)
    assert.ok(!s.ducked && !s.voice.talking)
  }finally{mock.timers.reset()}
})

test('lines wait their turn, the important one goes first and stale ones are dropped',async()=>{
  const s=studio([...pool('cats-a',1),...pool('cats-b',1),...pool('cats-c',1),...pool('cats-d',1)])
  s.voice.say('cats','a')
  s.voice.say('cats','b',{fresh:9})
  s.voice.say('cats','c',{priority:3,fresh:9})
  s.voice.say('cats','d',{fresh:1})
  await s.wait(.2)
  assert.deepEqual(s.log,['cats-a-1'])
  assert.ok(s.ducked && s.voice.talking)
  await s.wait(8)
  assert.deepEqual(s.log,['cats-a-1','cats-c-1','cats-b-1'])
  assert.equal(s.most,1,'one line at a time')
  assert.ok(!s.ducked && !s.voice.talking)
})

test('a skip stops the line and the queue at once, even while a clip loads',async()=>{
  const s=studio([...pool('cats-a',1,5),...pool('cats-b',1)])
  s.voice.say('cats','a')
  s.voice.say('cats','b',{fresh:60})
  await s.wait(1)
  assert.equal(s.playing.size,1)
  s.voice.stop()
  assert.equal(s.playing.size,0)
  assert.ok(!s.ducked)
  await s.wait(9)
  assert.deepEqual(s.log,['cats-a-1'])
  const late=studio(pool('cats-a',1),[],.5)
  late.voice.say('cats','a')
  await late.wait(.2)
  late.voice.stop()
  await late.wait(3)
  assert.deepEqual(late.log,[])
})

test('no line comes back before its alternatives, or within three minutes',async()=>{
  const s=studio(pool('cats-a',3))
  for(let i=0;i<9;i++){ s.voice.say('cats','a'); await s.wait(rest/3+1) }
  for(let i=0;i<9;i+=3) assert.equal(new Set(s.log.slice(i,i+3)).size,3,s.log.join())
  const one=studio(pool('cats-a',1))
  for(let i=0;i<3;i++){ one.voice.say('cats','a'); await one.wait(5) }
  assert.equal(one.log.length,1,'a lone line is not a catchphrase')
})

test('stories and fanfares have the floor',async()=>{
  const s=studio([...pool('cats-a',1,4),...pool('cats-b',1)])
  s.voice.say('cats','a')
  await s.wait(1)
  s.voice.floor(true)
  assert.equal(s.playing.size,0,'a story cuts the announcer off')
  s.voice.say('cats','b',{fresh:3})
  await s.wait(2)
  assert.equal(s.log.length,1)
  s.voice.floor(false)
  await s.wait(3)
  assert.deepEqual(s.log,['cats-a-1','cats-b-1'])
  const win=studio(pool('cats-a',1))
  win.voice.after(2.5)
  win.voice.say('cats','a',{fresh:6})
  await win.wait(2.3)
  assert.equal(win.log.length,0)
  await win.wait(.5)
  assert.equal(win.log.length,1)
})

test('a line must fit before the next screen, and missing clips or silence never get stuck',async()=>{
  const lines=[{id:'cats-a-1',seconds:4},{id:'cats-a-2',seconds:1.8},...pool('cats-b',1),...pool('shared-c',1)]
  const s=studio(lines,['cats-b-1'])
  s.voice.say('cats','a',{within:2})
  await s.wait(3)
  assert.deepEqual(s.log,['cats-a-2'])
  s.voice.say('cats','b')
  s.voice.say('cats','c')
  s.voice.say('cats','nothing')
  s.voice.read('cats','Never recorded?')
  await s.wait(3)
  assert.deepEqual(s.log,['cats-a-2','shared-c-1'],'a shared line steps in')
  s.voice.on=false
  s.voice.say('cats','a')
  await s.wait(5)
  s.voice.on=true
  await s.wait(5)
  assert.equal(s.log.length,2,'nothing is saved up while the switch is off')
  mock.timers.reset()
})

test('the announcer describes the same ending as the TV',()=>{
  const seen=new Set<string|undefined>()
  for(let n=0;n<600;n++) {
    const size=face.minPlayers+n%5
    const seats:Seat[]=Array.from({length:size},(_,i)=>({i,number:i+1,name:'P'+i,online:true,local:false}))
    const r=new StepRound(face.play!,seats,1), star=1
    for(const p of seats) send(r,p.number)
    advance(r)
    for(const p of seats){
      const others=seats.filter(o=>o!==p && (n%3 || o.number!==star)), any=others[Math.floor(Math.random()*others.length)].number
      assert.equal(vote(r,p.number,n%3===1 && p.number!==star?star:any),undefined)
    }
    advance(r)
    const text=r.result(), ending=r.rules.ending!(r)
    seen.add(ending)
    assert.equal(ending==='clean-sweep',/Every single vote/.test(text),text)
    assert.equal(ending==='winner' || ending==='clean-sweep',/wins!/.test(text),text)
  }
  assert.deepEqual([...seen].sort(),['clean-sweep','tie','winner'])
})

test('every recorded clip is on disk, short, and reads a question the game really asks',()=>{
  const spoken=new Set<string>()
  const asked=(id:string,texts:string[])=>texts.forEach(t=>spoken.add(id+'-prompt-'+slug(t)))
  asked('copycats',require('../games/copycats/prompts').challenges.flatMap((c:{questions:string[][]})=>c.questions.flat()))
  asked('front-page-faces',require('../games/front-page-faces/prompts').prompts)
  asked('noise-complaint',require('../games/noise-complaint/sounds').scenes)
  const ids=new Set<string>()
  for(const [folder,lines] of Object.entries(voicePacks)) for(const line of lines) {
    const {id,seconds}=line
    assert.ok(!ids.has(id),'duplicate recording '+id)
    ids.add(id)
    assert.ok(id.startsWith((folder==='src'?'shared':path.basename(folder))+'-'),id)
    if('text' in line){
      assert.ok(typeof line.text==='string' && line.text.trim() && seconds>.4 && seconds<7,id)
      continue
    }
    assert.ok(fs.existsSync(path.join(__dirname,'..',folder,'audio/ui',id+'.mp3')),id)
    assert.ok(seconds>.4 && seconds<7,id)
    if(id.includes('-prompt-')) assert.ok(spoken.has(id),id)
  }
  assert.equal(slug('Your face when the hairdresser says “Oops”'),'your-face-when-the-hairdresser-says-oops')
})

test('the five recorded hosts cover the guide, timed warnings and end of a match',()=>{
  const lines=Object.values(voicePacks).flat()
  for(const gameId of ['copycats','front-page-faces','noise-complaint','wild-cards','sketchy-business']){
    const game=games.find(g=>g.id===gameId)!
    const pack=lines.filter(l=>l.id.startsWith(game.id+'-'))
    for(const moment of ['rules-intro','final-winner','round-one',...game.steps.map((_,i)=>'rules-step-'+(i+1))]){
      const base=game.id+'-'+moment
      assert.ok(pack.some(l=>l.id===base||l.id===base+'-1'),base)
    }
    for(const t of [10,5]){
      const id=game.id+'-countdown-'+t
      const clip=pack.find(l=>l.id===id)
      assert.ok(clip && !('text' in clip) && clip.seconds<=2.2,id)
    }
  }
})
