import { Match } from '../core/Match'
import { RoundState } from '../core/RoundState'
import { games } from '../src/catalog'
import assert from 'node:assert/strict'
import test from 'node:test'
import { Room, joinLink, playerName, validCode } from '../core/net'
import { game } from '../games/copycats/game'

const settings = {id:'demo',maxPlayers:2,network:{capabilities:['private','actions']}}
const join = (i:number,name='') => ({type:'join',i,name})

test('seat ownership, locks and private data are isolated per room',()=>{
  const actions:number[]=[]
  const room=new Room(settings,['One','Two','Three'],{
    privateView:seat=>({seat}),
    action:seat=>{actions.push(seat);return undefined}
  })
  assert.ok(validCode(room.code))
  room.act('token-a',join(0,'Guest'))
  room.act('token-a',join(1))
  assert.equal(room.seats.length,1)
  assert.ok(room.act('token-b',join(0)))
  room.act('token-b',join(1,'Guest'))
  assert.ok(room.act('token-c',join(2)))
  assert.deepEqual(room.view('token-a').privateView,{seat:1})
  assert.deepEqual(room.view('token-b').privateView,{seat:2})
  assert.equal(room.view('observer').privateView,undefined)
  assert.ok(!JSON.stringify(room.view('observer')).includes('token-'))
  room.locked=true
  room.presence('token-a',false)
  assert.ok(room.action('token-a','wave',{}))
  room.presence('token-a',true)
  assert.equal(room.view('token-a').mine,1)
  room.action('token-a','wave',{seat:2})
  assert.deepEqual(actions,[1])
  room.remove(1)
  assert.ok(room.act('token-c',join(0)))
  assert.ok(room.action('token-a','wave',{}))
  room.locked=false
  room.act('token-c',join(0))
  assert.equal(room.view('token-c').mine,1)
  room.close()
  assert.equal(room.seats.length,0)
  assert.ok(room.act('token-c',join(0)))
})

test('names respect grapheme limits and address restrictions',()=>{
  const family='👩‍👩‍👧‍👦'
  assert.equal(playerName(family.repeat(24)),family.repeat(24))
  assert.equal(playerName(family.repeat(25)),null)
  assert.equal(playerName('  M\n  Jones '),'M Jones')
  assert.equal(playerName([10,20,30,40].join('.')),null)
})

test('hosted links keep the project path and local discovery fails closed',()=>{
  const code='FAM3LY'
  assert.equal(joinLink('https://family.example/party/index.html?test=1',{mode:'pages'},code),
    'https://family.example/party/phone.html#'+code)
  assert.throws(()=>joinLink('https://'+[10,20,30,40].join('.'),{mode:'pages'},code))
  assert.throws(()=>joinLink('http://localhost/',{mode:'local'},code))
  assert.throws(()=>joinLink('https://family.example/',{mode:'pages'},'invalid'))
})

test('Copycats only accepts the seated player’s configured reactions',()=>{
  const events:string[]=[]
  const hooks=game.lobby.host({react:(seat,motion)=>events.push(seat+':'+motion),refresh:()=>{}})
  const room=new Room(game,game.cast.map(c=>c.name),hooks)
  room.act('first',join(0))
  assert.equal(room.seats[0].name,game.cast[0].name)
  assert.ok(room.action('first','react','unknown'))
  assert.ok(room.action('visitor','react','cheer'))
  room.action('first','react','cheer')
  assert.deepEqual(events,['1:cheer'])
})

test('TV rename respects ownership, defaults and seat reuse',()=>{
  const room=new Room(settings,['One','Two'])
  room.act('phone',join(0))
  room.act('tv',join(1),true)
  const [phone,local]=room.seats
  assert.ok(room.renameLocal(phone,'Changed'))
  assert.ok(room.renameLocal(local,'W'.repeat(25)))
  assert.equal(room.renameLocal(local,'Grandma'),undefined)
  assert.equal(room.view('phone').seats[1].name,'Grandma')
  room.renameLocal(local,'')
  assert.equal(local.name,'Two')
  room.remove(2)
  room.act('tv2',join(1),true)
  assert.ok(room.renameLocal(local,'Stale'))
  assert.equal(room.seats[1].name,'Two')
})

test('ten-player rounds protect prompts and entries, reject repeat votes and reset on replay',()=>{
  for (const title of games) {
    const rules=title.round
    if(!rules) continue
    const hooks=title.lobby.host({react(){},refresh(){}})
    const room=new Room(title,title.cast.map(actor=>actor.name),hooks)
    for(let i=0;i<10;i++) assert.equal(room.act('phone'+i,join(i)),undefined)
    const state=room.round=new RoundState(rules,room.seats,1)
    assert.equal(room.view('visitor').round,undefined)
    assert.ok(room.act('phone1',{type:'leave'}))
    assert.equal(state.advance(),false)
    assert.ok(room.action('phone0','write:1',''))
    for(let i=0;i<10;i++){
      const token='phone'+i
      const entry:string=title.id==='copycats'?'Item '+i:title.id==='front-page-faces'?'🤩':
        Array.from({length:8},(_,j)=>String(j).repeat(4)).find(v=>rules.valid(v,state.rules.prompt(i+1)))!
      assert.equal(room.action(token,'write:1',entry),undefined)
      assert.ok(room.action(token,'write:1',entry))
      assert.equal(room.view(token).round?.sent,true)
    }
    assert.ok(!JSON.stringify(room.view('phone1')).includes('Item 0'))
    assert.equal(state.advance(),true)
    assert.ok(room.action('phone0','vote:1',1))
    assert.ok(room.action('phone0','vote:1',99))
    for(let i=0;i<10;i++){
      assert.equal(room.action('phone'+i,'vote:1',i===9?1:i+2),undefined)
      assert.ok(room.action('phone'+i,'vote:1',2))
    }
    assert.ok(state.advance())
    assert.match(state.result(),state.rules.odd?/fooled/:/tie/)
    room.round=new RoundState(rules,room.seats,2)
    assert.ok(room.action('phone1','write:1','Old'))
    assert.equal(room.view('phone1').round?.sent,false)
    room.close()
    assert.equal(room.round,undefined)
  }
})

test('Second Dinner rotates challenges and validates the specific ticket type on the TV',()=>{
  const entries=['Can opener','[[1,10,10,15,12],[4,0,160]]','07','10']
  const bad=[['','x'.repeat(25)],['[]','[[0,1]]','[[0,241,0]]','[[5,3,5]]','[[1,2,3]]'.repeat(4000)],['11','70','09','034'],['-1','11','2.2','01']]
  const cast=game.cast.slice(0,10).map((actor,i)=>({i,number:i+1,name:actor.name,online:true,local:false}))
  for(let n=1;n<=32;n++){
    const round=new RoundState(game.round,cast,n)
    const mode=(n-1)%4
    assert.equal(round.rules.variant,['text','drawing','snack','meter'][mode])
    const prompts=cast.map(p=>round.view(p.number).prompt)
    assert.equal(prompts.filter(v=>v===round.view(round.rules.odd!).prompt).length,1)
    assert.equal(new Set(prompts).size,2)
    for(const entry of bad[mode])assert.ok(round.act(1,'write:'+n,entry))
    for(const p of cast)assert.equal(round.act(p.number,'write:'+n,entries[mode]),undefined)
    assert.ok(round.advance())
    for(const p of cast)assert.equal(round.act(p.number,'vote:'+n,p.number===round.rules.odd?p.number%10+1:round.rules.odd),undefined)
    assert.ok(round.advance())
    assert.match(round.result(),/caught/)
  }
})

test('match scores add up across rounds, share places and end on schedule',()=>{
  const seats=game.cast.slice(0,4).map((actor,i)=>({i,number:i+1,name:actor.name,online:true,local:false}))
  const face=games.find(g=>g.id==='front-page-faces')!
  const play=(rules:NonNullable<typeof face.round>,id:number,entry:string,votes:(odd:number)=>number[])=>{
    const r=new RoundState(rules,seats,id)
    for(const p of seats)assert.equal(r.act(p.number,'write:'+id,entry),undefined)
    r.advance()
    votes(r.rules.odd ?? 0).forEach((v,i)=>v && assert.equal(r.act(i+1,'vote:'+id,v),undefined))
    return r
  }
  const match=new Match(2)
  const one=play(face.round!,1,'🤩',()=>[2,1,2,2])
  match.record(one)
  assert.equal(match.played,0,'an unfinished vote never scores')
  one.advance()
  match.record(one)
  match.record(one)
  assert.equal(match.played,1)
  assert.deepEqual(one.view(2).score,{points:4,total:4,place:1,final:false})
  assert.deepEqual(one.view(3).score,{points:0,total:0,place:3,final:false})
  const two=play(face.round!,2,'🤩',()=>[2,1,1,1])
  two.advance()
  match.record(two)
  assert.ok(match.finished && two.final)
  assert.deepEqual(match.standings().map(s=>[s.seat,s.total,s.place]),[[1,5,1],[2,5,1],[3,0,3],[4,0,3]])
  const caught=play(game.round,1,'Tuna',odd=>[1,2,3,4].map(n=>n===odd?n%4+1:odd))
  caught.advance()
  assert.deepEqual([...caught.points()].map(([n,p])=>n===caught.rules.odd?p===0:p===2),[true,true,true,true])
  const escaped=play(game.round,1,'Tuna',()=>[2,1,4,3])
  escaped.advance()
  assert.equal(escaped.points().get(escaped.rules.odd!),3)
})
