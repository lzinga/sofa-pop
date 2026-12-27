import { Match } from '../core/Match'
import { StepRound } from '../core/StepRound'
import { advance, entry, face, send, vote } from './faces'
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

test('phones keep their room and their turn as host when the game changes',()=>{
  let cheers=0
  const room=new Room({...settings,maxPlayers:3},['One','Two','Three'],{action:()=>{cheers++;return undefined}}), {code}=room
  room.act('phone-a',join(0,'Ann'))
  room.act('phone-b',join(1,'Ben'))
  room.act('tv',join(2),true)
  assert.equal(room.guests,2,'Somebody on the TV has no phone to keep')
  room.locked=true
  room.rest()
  assert.deepEqual([room.view('phone-a').resting,room.view('phone-a').mine,room.seats.length],[true,null,0])
  assert.ok(room.act('phone-a',join(0)) && room.action('phone-a','wave',{}))
  assert.equal(cheers,0,'The old game hears nothing any more')
  room.newCode()
  room.change({...settings,id:'next'},['Uno','Dos'])
  assert.deepEqual([room.view('phone-b').game,room.view('phone-b').resting,room.code],['next',false,code])
  assert.equal(room.view('phone-b').locked,false)
  assert.equal(room.view('stranger').locked,true)
  assert.ok(room.act('stranger',join(0)))
  room.act('phone-b',join(0))
  assert.equal(room.host?.name,'Uno')
  room.act('phone-a',join(1))
  assert.equal(room.host?.name,'Dos','Whoever was here first leads again')
  room.remove(room.seats.find(seat=>seat.name==='Dos')!.number)
  assert.ok(room.act('phone-a',join(1)),'A removed phone is a stranger')
  assert.equal(room.guests,1)
})

/** A room with a pretend TV screen. Each press moves it on. */
function hosted(phones:number){
  const room=new Room({...settings,maxPlayers:10},game.cast.map(c=>c.name),{})
  const pressed:string[]=[]
  let now=1000, on=true
  room.clock=()=>now
  room.desk={
    menu:()=>({screen:String(pressed.length),next:{label:'Go!',on,why:on?'':'2 more to start'},
      pause:'Pause',back:{label:'Return to lobby',sure:'End this game?'}}),
    press:button=>{pressed.push(button)}
  }
  for(let i=0;i<phones;i++)room.act('phone'+i,join(i))
  const menu=(i:number)=>room.view('phone'+i).host
  return {room,pressed,menu,wait:(ms:number)=>{now+=ms},enable:(yes:boolean)=>{on=yes}}
}

test('only the first phone gets the host buttons, and only a current press counts',()=>{
  for(const size of [3,10]){
    const {room,pressed,menu,wait,enable}=hosted(size)
    const id=menu(0)!.id
    for(let i=1;i<size;i++){
      assert.equal(menu(i),undefined)
      assert.ok(room.press('phone'+i,'next',id))
    }
    assert.equal(room.view('visitor').host,undefined)
    assert.ok(room.press('visitor','next',id))
    assert.ok(room.press('phone0','next',id),'a brand new screen ignores the second half of a double tap')
    wait(600)
    for(const button of ['back ','press','constructor',7,null,undefined])assert.ok(room.press('phone0',button,id))
    for(const old of [undefined,null,Number(id),'0','99'])assert.ok(room.press('phone0','next',old))
    enable(false)
    assert.equal(room.press('phone0','next',id),'2 more to start')
    assert.deepEqual(pressed,[])
    enable(true)
    assert.equal(room.press('phone0','next',id),undefined)
    assert.ok(room.press('phone0','next',id),'stale')
    const second=menu(0)!.id
    assert.notEqual(second,id)
    assert.ok(room.press('phone0','next',second),'too fast')
    wait(600)
    assert.equal(room.press('phone0','pause',second),undefined)
    menu(0)
    wait(600)
    assert.equal(room.press('phone0','back',menu(0)!.id),undefined)
    assert.deepEqual(pressed,['next','pause','back'])
    assert.ok(!JSON.stringify(menu(0)).includes('phone'))
    room.close()
    assert.ok(room.press('phone0','next',id))
  }
})

test('the host role moves on after ten seconds or a goodbye, and comes back',()=>{
  const {room,menu,wait}=hosted(3)
  const host=()=>room.host?.number
  room.act('tv',join(5),true)
  assert.equal(host(),1)
  room.presence('phone0',false)
  wait(9000)
  assert.equal(host(),1,'a short dropout changes nothing')
  assert.ok(room.press('phone0','next',room.view('phone0').host?.id))
  room.presence('phone0',true)
  room.presence('phone0',false)
  wait(9000)
  assert.equal(host(),1)
  wait(1500)
  assert.equal(host(),2)
  assert.ok(menu(1) && !menu(0) && !menu(2))
  // The stand-in drops out too. The original host returns before that grace time ends.
  room.presence('phone1',false)
  assert.equal(host(),2)
  room.presence('phone0',true)
  assert.equal(host(),1)
  assert.ok(menu(0) && !menu(1))
  // Leaving hands over at once, and only to somebody who is online.
  room.act('phone0',{type:'leave'})
  assert.equal(host(),3)
  room.presence('phone1',true)
  assert.equal(host(),2)
  room.presence('phone1',false)
  room.presence('phone2',false)
  wait(20000)
  assert.equal(host(),2)
  room.presence('phone2',true)
  assert.equal(host(),3,'somebody online always gets the job')
  room.act('phone2',{type:'leave'})
  room.act('phone1',{type:'leave'})
  assert.equal(host(),undefined,'the TV player already has the remote')
})

test('names respect grapheme limits and address restrictions',()=>{
  const family='👩‍👩‍👧‍👦'
  assert.equal(playerName(family.repeat(24)),family.repeat(24))
  assert.equal(playerName(family.repeat(25)),null)
  assert.equal(playerName('  M\n  Jones '),'M Jones')
  assert.equal(playerName([10,20,30,40].join('.')),null)
})

test('hosted links keep the project path and local discovery fails closed',()=>{
  const code='FAM3LYABCDEFGHJK'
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

test('ten-player rounds protect answers, reject repeats and reset on replay',()=>{
  const room=new Room(face,face.cast.map(actor=>actor.name),face.lobby.host({react(){},refresh(){}}))
  for(let i=0;i<10;i++) assert.equal(room.act('phone'+i,join(i)),undefined)
  const r=room.round=new StepRound(face.play!,room.seats,1)
  assert.equal(room.view('visitor').round,undefined)
  assert.ok(room.act('phone1',{type:'leave'}))
  assert.equal(r.advance(),false)
  assert.ok(room.action('phone0','step:1:0',''))
  for(let i=0;i<10;i++){
    const mine={face:'🤩',quote:'Quote '+i}
    assert.equal(room.action('phone'+i,'step:1:0',mine),undefined)
    assert.ok(room.action('phone'+i,'step:1:0',mine))
    assert.equal(room.view('phone'+i).round?.sent,true)
  }
  assert.ok(advance(r))
  assert.ok(!JSON.stringify(room.view('phone1')).includes('Quote 0'))
  assert.ok(vote(r,1,1),'not for yourself')
  assert.ok(room.action('phone0','step:1:1',99))
  for(let i=1;i<=10;i++){
    assert.equal(vote(r,i,i%10+1),undefined)
    assert.ok(vote(r,i,i===2?3:2),'only once')
  }
  assert.ok(advance(r))
  assert.match(r.result(),/tie/)
  room.round=new StepRound(face.play!,room.seats,2)
  assert.ok(room.action('phone1','step:1:0',entry),'the last round is over')
  assert.equal(room.view('phone1').round?.sent,false)
  room.close()
  assert.equal(room.round,undefined)
})

test('while the TV has the floor, phones get no question, ballot or result and cannot act',()=>{
  const seats=game.cast.slice(0,4).map((actor,i)=>({i,number:i+1,name:actor.name,online:true,local:false}))
  const r=new StepRound(face.play!,seats,1), match=new Match(1)
  const silent=()=>{
    r.held=true
    for(const {number} of seats){
      assert.deepEqual(r.view(number),{id:1,variant:undefined,phase:r.phase,sent:false,wait:true})
      assert.ok(send(r,number))
    }
    r.held=false
    assert.equal(r.view(1).wait,undefined)
  }
  silent()
  for(const {number} of seats)assert.equal(send(r,number),undefined)
  assert.ok(r.advance() && r.held,'the TV shows the cards first')
  silent()
  for(const {number} of seats)assert.equal(vote(r,number,number%4+1),undefined)
  assert.ok(r.advance() && r.held,'and builds some suspense')
  match.record(r)
  silent()
  // The last totals belong to the TV until its final scores have landed.
  assert.deepEqual(r.view(1).score,{points:r.points().get(1),final:false})
  r.podium=true
  assert.equal(r.view(1).score?.final,true)
  assert.equal(r.view(1).score?.place,match.standings().find(s=>s.seat===1)!.place)
})

test('the answers are dropped at the end of a match, and the scores stay',()=>{
  const seats=game.cast.slice(0,3).map((actor,i)=>({i,number:i+1,name:actor.name,online:true,local:false}))
  const r=new StepRound(face.play!,seats,1)
  for(const n of [1,2,3]) send(r,n)
  advance(r)
  for(const n of [1,2,3]) vote(r,n,n===1?2:1)
  advance(r)
  const points=[...r.points()], result=r.result()
  r.forget()
  assert.equal(r.answers(r.rules.play[0]).size,0)
  assert.deepEqual([...r.points()],points)
  assert.equal(r.result(),result)
})

test('match scores add up across rounds, share places and end on schedule',()=>{
  const seats=game.cast.slice(0,4).map((actor,i)=>({i,number:i+1,name:actor.name,online:true,local:false}))
  const play=(id:number,votes:number[])=>{
    const r=new StepRound(face.play!,seats,id)
    for(const p of seats)assert.equal(send(r,p.number),undefined)
    advance(r)
    votes.forEach((v,i)=>v && assert.equal(vote(r,i+1,v),undefined))
    return r
  }
  const match=new Match(2)
  const one=play(1,[2,1,2,2])
  match.record(one)
  assert.equal(match.played,0,'an unfinished vote never scores')
  advance(one)
  match.record(one)
  match.record(one)
  assert.equal(match.played,1)
  assert.deepEqual(one.view(2).score,{points:4,total:4,place:1,final:false})
  assert.deepEqual(one.view(3).score,{points:0,total:0,place:3,final:false})
  const two=play(2,[2,1,1,1])
  advance(two)
  match.record(two)
  assert.ok(match.finished && two.final)
  assert.deepEqual(match.standings().map(s=>[s.seat,s.total,s.place]),[[1,5,1],[2,5,1],[3,0,3],[4,0,3]])
})

test('somebody new may join during the final scores, and only then',()=>{
  const room=new Room({...settings,maxPlayers:4},face.cast.map(c=>c.name))
  for(let i=0;i<3;i++)room.act('phone'+i,join(i))
  const r=room.round=new StepRound(face.play!,room.seats,1)
  const late=()=>room.act('late',join(3))
  assert.ok(room.view('late').playing && late())
  for(const {number:n} of room.seats)send(r,n)
  advance(r)
  assert.ok(late())
  for(const {number:n} of room.seats)vote(r,n,n%3+1)
  advance(r)
  new Match(1).record(r)
  assert.ok(late(),'the TV is still revealing the places')
  r.podium=true
  assert.equal(room.view('late').locked,false)
  room.locked=true
  assert.ok(late())
  room.locked=false
  assert.equal(late(),undefined)
  assert.ok(room.act('phone0',{type:'leave'}),'nobody drops off the podium')
  // The last results are not theirs.
  assert.deepEqual(room.view('late').round,{id:1,variant:r.rules.variant,phase:'result',sent:false,wait:true})
  assert.equal(room.view('phone0').round?.wait,undefined)
  assert.equal(new StepRound(face.play!,room.seats,2).view(4).wait,undefined)
})
