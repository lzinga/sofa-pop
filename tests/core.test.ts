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
      const entry:string=title.id==='wild-cards'?JSON.stringify(['Item '+i,'Joke '+i]):title.id==='copycats'?'Item '+i:title.id==='front-page-faces'?'🤩':
        '012'
      assert.equal(room.action(token,'write:1',entry),undefined)
      assert.ok(room.action(token,'write:1',entry))
      assert.equal(room.view(token).round?.sent,true)
    }
    assert.ok(!JSON.stringify(room.view('phone1')).includes('Item 0'))
    assert.equal(state.advance(),true)
    assert.ok(room.action('phone0','vote:1',1))
    assert.ok(room.action('phone0','vote:1',99))
    if(state.ballot){
      while(state.ballot){
        const action='vote:1:'+state.ballotIndex
        assert.equal(state.crowd.length,8)
        for(const [i,p] of state.crowd.entries()){
          const token='phone'+(p.number-1)
          assert.equal(room.action(token,action,i%2+1),undefined)
          assert.ok(room.action(token,action,2))
        }
        assert.ok(state.advance())
      }
      assert.equal(state.ballots.length,10)
      assert.deepEqual([...state.points().values()],Array(10).fill(100))
    }else{
      for(let i=0;i<10;i++){
        assert.equal(room.action('phone'+i,'vote:1',i===9?1:i+2),undefined)
        assert.ok(room.action('phone'+i,'vote:1',2))
      }
      assert.ok(state.advance())
      assert.match(state.result(),state.rules.odd?/fooled/:/tie/)
    }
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

test('while the TV has the floor, phones get no prompt, ballot or result and cannot act',()=>{
  const seats=game.cast.slice(0,4).map((actor,i)=>({i,number:i+1,name:actor.name,online:true,local:false}))
  for(const {id,round:rules} of games){
    if(!rules) continue
    const r=new RoundState(rules,seats,1)
    const match=new Match(1)
    const entry=(seat:number)=>id==='wild-cards'?'["Goose","Toast"]':id==='copycats'?'Tuna':id==='front-page-faces'?'🤩':
      '012'
    const silent=(phase:string)=>{
      r.held=true
      for(const {number} of seats){
        const view=r.view(number)
        assert.ok(view.wait && !view.sent)
        assert.equal(view.prompt,'')
        assert.equal(view.result,undefined)
        assert.equal(view.score,undefined)
        assert.equal(r.act(number,phase+':1'+(r.ballot?':'+r.ballotIndex:''),phase==='vote'?number%4+1:entry(number)),'Look at the TV!')
      }
      assert.equal(r.progress.size,phase==='write'?0:phase==='vote'?0:r.ballots.length?2:4)
      r.held=false
      assert.equal(r.view(r.crowd[0].number).wait,undefined)
    }
    silent('write')
    for(const {number} of seats)assert.equal(r.act(number,'write:1',entry(number)),undefined)
    assert.ok(r.advance())
    if(r.ballot){
      while(r.ballot){
        silent('vote')
        for(const p of r.crowd)assert.equal(r.act(p.number,'vote:1:'+r.ballotIndex,1),undefined)
        assert.ok(r.advance())
      }
    }else{
      silent('vote')
      assert.equal(r.view(1).prompt,r.rules.ballot ?? r.rules.question)
      for(const {number} of seats)assert.equal(r.act(number,'vote:1',number%4+1),undefined)
      assert.ok(r.advance())
    }
    match.record(r)
    silent('result')
    // The last totals belong to the TV until its final scores have landed.
    assert.deepEqual(r.view(1).score,{points:r.points().get(1),final:false})
    r.podium=true
    assert.equal(r.view(1).score?.final,true)
    assert.equal(r.view(1).score?.place,match.standings().find(s=>s.seat===1)!.place)
  }
})

test('the result cheers a clean sweep and a close call, but only at a bigger table',()=>{
  const face=games.find(g=>g.id==='front-page-faces')!.round!
  const play=(votes:number[])=>{
    const r=new RoundState(face,votes.map((_,i)=>({i,number:i+1,name:'Ava',online:true,local:false})),1)
    votes.forEach((_,i)=>r.act(i+1,'write:1','🤩'))
    r.advance()
    votes.forEach((v,i)=>assert.equal(r.act(i+1,'vote:1',v),undefined))
    assert.ok(r.advance())
    return r
  }
  const sweep=play([2,1,2,2,2]), whisker=play([2,1,2,2,1]), clear=play([2,1,2,2,3,2])
  assert.equal(sweep.result(),'#2 Ava wins! Every single vote!')
  assert.deepEqual([...sweep.points().values()],[1,5,0,0,0])
  assert.equal(whisker.result(),'#2 Ava wins! By a whisker!')
  assert.deepEqual([...whisker.points().values()],[2,4,0,0,0])
  assert.equal(clear.result(),'#2 Ava wins!')
  assert.equal(play([2,1,2,2]).result(),'#2 Ava wins!')
  assert.match(play([2,1,1,2,3]).result(),/tie!/)
})

test('every round game explains itself on the TV, briefly',()=>{
  for(const {id,round:rules} of games.filter(g=>g.round))for(let n=1;n<=8;n++){
    const {brief,recap,coach,voteCoach,nudge}=rules!.create([1,2,3,4],n)
    assert.ok(brief && brief.length>=1 && brief.length<=3,id+' brief '+n)
    assert.ok(brief.every(line=>line.length<=95),id+' has a long line')
    assert.ok(recap && recap.length<=2 && recap.every(line=>line.length<=95),id+' recap')
    assert.ok(coach && voteCoach,id)
    assert.ok(nudge?.('Sam').includes('Sam'),id)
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

test('somebody new may join during the final scores, and only then',()=>{
  const face=games.find(g=>g.id==='front-page-faces')!
  const room=new Room({...settings,maxPlayers:4},face.cast.map(c=>c.name))
  for(let i=0;i<3;i++)room.act('phone'+i,join(i))
  const r=room.round=new RoundState(face.round!,room.seats,1)
  const late=()=>room.act('late',join(3))
  assert.ok(room.view('late').playing && late())
  for(const {number:n} of room.seats)r.act(n,'write:1','🤩')
  r.advance()
  assert.ok(late())
  for(const {number:n} of room.seats)r.act(n,'vote:1',n%3+1)
  r.advance()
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
  assert.deepEqual(room.view('late').round,{id:1,variant:r.rules.variant,phase:'result',sent:false,prompt:'',wait:true})
  assert.equal(room.view('phone0').round?.wait,undefined)
  assert.equal(new RoundState(face.round!,room.seats,2).view(4).wait,undefined)
})
