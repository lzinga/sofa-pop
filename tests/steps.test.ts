import assert from 'node:assert/strict'
import test from 'node:test'
import { Absence } from '../core/Absence'
import { StepRound } from '../core/StepRound'
import type { Seat } from '../core/net/room'
import { ballotStep } from '../core/steps/ballot'
import { favourite } from '../core/steps/favourite'
import { choiceStep } from '../core/steps/choice'
import { drawStep } from '../core/steps/draw'
import { defineRound, defineStep, type Placed, type StepRules } from '../core/steps/step'
import { textStep } from '../core/steps/text'
import { voteStep } from '../core/steps/vote'
import { spot } from './faces'

const say=textStep({seconds:30,limit:20})
const pick=choiceStep({seconds:20})
const accuse=voteStep({seconds:20})
const mark=ballotStep({seconds:20,letters:false})
const sketch=drawStep({seconds:60})
const line='[[1,10,10,15,12]]'

function table(play:Placed[],size=4,rules:Partial<StepRules>={}) {
  let now=0
  const seats:Seat[]=Array.from({length:size},(_,i)=>({i,number:i+1,name:'P'+(i+1),online:true,local:false}))
  const game=defineRound({steps:{say,pick,accuse,mark,sketch},
    deal:()=>({title:'Test',brief:['Go'],play,score:()=>0,result:()=>'Done',...rules})})
  const r=new StepRound(game,seats,7,1,seats)
  r.clock=()=>now
  const act=(seat:number,value:unknown,index=r.index)=>r.act(seat,'step:7:'+index,value)
  return {r,seats,act,game,
    draft:(seat:number,value:unknown)=>r.act(seat,'draft:7:'+r.index,value),
    open(){r.held=false;r.startTimer()},
    late(){now+=1e6;assert.ok(r.expire())}}
}

test('steps run in order, only for the people in them, and the TV can hold and reveal',()=>{
  const first=say.ask(seat=>({question:'Secret '+seat}),{reveal(){}})
  const second=pick.ask((_,r)=>({question:'Which?',options:[...r.answers(first).values()]}),{who:[2,3],show(){}})
  const t=table([first,second]), {r}=t
  assert.ok(r.opening)
  for(const {number:n} of t.seats){
    assert.deepEqual(r.view(n).step,{name:'say',index:0,prompt:{question:'Secret '+n}})
    assert.ok(!JSON.stringify(r.view(n)).includes('Secret '+(n%4+1)),'only your own question')
    assert.equal(t.act(n,'A'+n),undefined)
    assert.ok(r.view(n).sent)
  }
  assert.ok(r.ready && r.advance())
  assert.ok(r.revealing && r.held && !r.opening)
  assert.ok(r.view(2).wait)
  assert.ok(r.advance())
  assert.ok(r.index===1 && r.held,'the TV shows something first')
  assert.equal(t.act(2,'A1'),'Look at the TV!')
  t.open()
  assert.deepEqual(r.crowd.map(p=>p.number),[2,3])
  assert.ok(r.view(1).wait && !r.view(2).wait)
  assert.equal(t.act(1,'A1'),'Look at the TV!')
  assert.equal(t.act(2,'nonsense'),'Please check your answer.')
  assert.equal(t.act(2,'A1',0),'That step has ended.')
  assert.equal(t.act(2,'A1'),undefined)
  assert.equal(t.act(2,'A4'),'Already received.')
  assert.equal(t.act(3,'A1'),undefined)
  assert.ok(r.advance())
  assert.equal(r.phase,'result')
  assert.deepEqual([...r.answers(second)],[[2,'A1'],[3,'A1']])
  assert.equal(r.view(1).result,'Done')
  assert.equal(r.advance(),false)
})

test('a step with nobody to act is passed over',()=>{
  const a=say.ask({question:'A'}), b=say.ask({question:'B'},{who:[]}), c=say.ask({question:'C'},{who:r=>[...r.answers(a).keys()].slice(0,1)})
  const t=table([a,b,c])
  for(const p of t.seats)t.act(p.number,'Hi')
  t.r.advance()
  assert.equal(t.r.index,2)
  assert.deepEqual(t.r.crowd.map(p=>p.number),[1])
})

test('at the deadline a draft counts, then a fallback, and otherwise there is no answer',()=>{
  const a=say.ask({question:'A'}), b=drawStep({seconds:60,timeout:()=>line})
  const t=table([a])
  t.open()
  assert.equal(t.act(1,'Sent'),undefined)
  assert.equal(t.draft(2,'Half a th'),undefined)
  assert.ok(t.draft(3,'x'.repeat(21)),'too long to keep')
  t.late()
  assert.deepEqual([...t.r.answers(a)],[[1,'Sent'],[2,'Half a th']])
  assert.ok(t.r.view(2).kept && !t.r.view(2).auto && t.r.view(2).sent)
  assert.ok(!t.r.standIn(a,2))
  assert.ok(t.r.view(3).abstained && !t.r.view(3).auto)
  assert.equal(t.act(3,'Late'),'Time is up.')
  const d=b.ask({question:'Draw'}), u=new StepRound(defineRound({steps:{b},deal:()=>({title:'',brief:[],play:[d],score:()=>0,result:()=>''})}),t.seats,1,1,t.seats)
  u.startTimer()
  let now=0
  u.clock=()=>now
  now=1e9
  assert.ok(u.expire())
  assert.equal(u.answers(d).size,4)
  assert.ok(u.standIn(d,1) && u.view(1).auto)
})

test('a TV-only check refuses with its own words and never reaches the phone',()=>{
  const a=say.ask({question:'Fake?'},{check:answer=>answer==='truth'?'That is the real one!':undefined})
  const t=table([a])
  t.open()
  assert.equal(t.act(1,'truth'),'That is the real one!')
  assert.ok(!t.r.view(1).sent)
  assert.ok(!JSON.stringify(t.r.view(1)).includes('real one'))
  t.draft(2,'truth')
  t.late()
  assert.ok(!t.r.answers(a).has(2),'nor does a draft get around it')
})

test('the host may go on without somebody, whose answer stays and who may return',()=>{
  const a=say.ask({question:'A'}), b=say.ask({question:'B'}), c=say.ask({question:'C'})
  const t=table([a,b,c],3), {r}=t
  t.open()
  let now=1e6
  const absence=new Absence(()=>now)
  t.act(1,'x');t.act(2,'x')
  Object.assign(t.seats[2],{online:false,lost:now})
  now+=31000
  const offer=absence.offer(r)!
  assert.ok(offer.enough)
  assert.equal(absence.skip(r,offer.key),r)
  assert.ok(r.ready && r.advance())
  assert.deepEqual(r.crowd.map(p=>p.number),[1,2],'nobody waits in the next step either')
  assert.equal(r.answers(a).size,2)
  t.seats[2].online=true
  assert.equal(t.act(3,'Back'),undefined)
  t.act(1,'x');t.act(2,'x')
  r.advance()
  assert.equal(r.crowd.length,3)
})

test('a wrong setup says which step is wrong, and answers have a size limit',()=>{
  const stray=textStep({seconds:9,limit:5}).ask({question:'?'})
  assert.throws(()=>table([say.ask({question:'ok'}),stray]),/step 2 .*not declared/i)
  assert.throws(()=>table([]),/no steps/i)
  const t=table([say.ask({question:'A'})])
  assert.ok(t.act(1,'x'.repeat(70000)))
  assert.ok(t.act(1,undefined))
})

test('mostVoted needs a clear leader',()=>{
  const v=accuse.ask(seat=>({question:'Who?',entries:[1,2,3,4].filter(n=>n!==seat).map(n=>({seat:n,label:'P'+n}))}))
  const votes=(...all:number[])=>{
    const t=table([v])
    all.forEach((n,i)=>{if(n)assert.equal(t.act(i+1,n),undefined)})
    return t.r.mostVoted(v)
  }
  assert.equal(votes(2,1,2,2),2)
  assert.equal(votes(2,1,2,1),undefined)
  assert.equal(votes(),undefined)
  assert.ok(table([v]).act(1,1),'never yourself')
})

test('core steps accept good answers and refuse bad ones',()=>{
  const cases:[{valid(a:unknown,p:any):boolean},unknown,unknown[],unknown[]][]=[
    [say,{question:'?'},['Tuna','é'.repeat(20)],['',' ','two  spaces',' edge','x'.repeat(21),'1.2.3.4',5,null,{},'a\nb']],
    [pick,{question:'?',options:['A','B'],mine:1},['A'],['B','C','',0,null]],
    [accuse,{question:'?',entries:[{seat:2,label:'x'}]},[2],[1,'2',null,2.5]],
    [sketch,{question:'?'},[line],['[]','[[9,1,1]]','',7,null,'[[1,1000,1]]']]
  ]
  for(const [step,prompt,good,bad] of cases){
    for(const a of good){
      assert.ok(step.valid(a,prompt),JSON.stringify(a))
      assert.deepEqual(JSON.parse(JSON.stringify(a)),a)
    }
    for(const a of bad)assert.equal(step.valid(a,prompt),false,JSON.stringify(a))
  }
})

test('core steps stay free of games, the TV engine and the app',()=>{
  const fs=require('node:fs'), path=require('node:path'), dir=path.join(__dirname,'../core/steps')
  for(const file of fs.readdirSync(dir)){
    const text=fs.readFileSync(path.join(dir,file),'utf8')
    for(const [,from] of text.matchAll(/from '([^']+)'/g))
      assert.ok(from.startsWith('.') && !/games\/|\/src\//.test(from),file+' imports '+from)
  }
})

test('somebody who missed the round still sees the result',()=>{
  const seats:Seat[]=[1,2,3].map((number,i)=>({i,number,name:'P'+number,online:true,local:false}))
  const only=say.ask({question:'Go'})
  const r=new StepRound(defineRound({steps:{say},deal:()=>({title:'',brief:[],play:[only],score:()=>1,result:()=>'Done'})}),seats.slice(0,2),1,1,seats)
  r.held=false
  for(const seat of [1,2]) assert.equal(r.act(seat,'step:1:0','x'),undefined)
  assert.ok(r.view(3).wait)
  r.advance()
  assert.equal(r.view(3).result,'Done')
  assert.ok(!r.view(3).wait)
})

test('dealt cards hold the phones, and a vote is a vote everywhere',()=>{
  const a=say.ask({question:'A'}), v=accuse.ask(seat=>({question:'Who?',entries:[1,2,3,4].filter(n=>n!==seat).map(n=>({seat:n,label:'P'+n}))}),{cards:{from:a}})
  const t=table([a,v]), {r}=t
  assert.ok(!r.voting)
  for(const p of t.seats)t.act(p.number,'Hi')
  r.advance()
  assert.ok(r.held && r.voting && r.view(1).wait)
  assert.deepEqual([...r.order].sort(),[1,2,3,4])
  t.open()
  for(const p of t.seats)t.act(p.number,p.number%4+1)
  r.advance()
  assert.ok(!r.held && !r.voting,'only a hidden role holds the result')
})

test('somebody who was not dealt in may join a step that says so, and only what they do counts',()=>{
  const seats:Seat[]=[1,2,3,4,5].map(n=>({i:n-1,number:n,name:'P'+n,online:n<5,local:false}))
  const a=say.ask({question:'A'}), b=say.ask({question:'B'},{who:r=>r.seated.map(p=>p.number)})
  const game=defineRound({steps:{say},deal:()=>({title:'T',brief:['Go'],play:[a,b],score:()=>1,result:()=>'Done'})})
  const play=(late:boolean)=>{
    const r=new StepRound(game,seats.slice(0,3),1,1,seats), act=(n:number)=>r.act(n,'step:1:'+r.index,'Hi')
    assert.ok(act(4),'not the first step')
    for(const n of [1,2,3])act(n)
    r.advance()
    assert.deepEqual(r.pending.map(p=>p.number),[1,2,3],'nobody waits for the others')
    if(late)assert.equal(act(4),undefined)
    for(const n of [1,2])act(n)
    // The last answers are in, so two people are enough to finish.
    assert.ok(r.canLose([seats[2]],2))
    r.excuse([seats[2]])
    assert.ok(r.ready && r.advance())
    return [...r.points().keys()]
  }
  assert.deepEqual(play(false),[1,2,3],'an earlier answer still counts')
  assert.deepEqual(play(true),[1,2,3,4])
})

test('a player who leaves without a single answer keeps their old total',()=>{
  const a=say.ask({question:'A'}), t=table([a])
  for(const n of [1,2,3])t.act(n,'Hi')
  t.seats[3].online=false
  t.r.excuse([t.seats[3]])
  t.r.advance()
  assert.deepEqual([...t.r.points().keys()],[1,2,3])
})

test('an unfinished draft comes back after a reload, and the step fills its gaps when time runs out',()=>{
  type Pair=[string,string]
  const pair=defineStep<null,Pair>({seconds:10,resume:true,phone(){},card(){},
    valid:(a):a is Pair=>Array.isArray(a) && a.length===2 && a.every(Boolean),
    partial:(a):a is Pair=>Array.isArray(a) && a.length===2,
    timeout:(_,draft=['',''])=>[draft[0] || 'x',draft[1] || 'y']})
  const placed=pair.ask(null)
  const deal=()=>{
    const seats:Seat[]=[1,2,3,4].map(number=>({i:number-1,number,name:'P',online:true,local:false}))
    const r=new StepRound(defineRound({steps:{pair},deal:()=>({title:'',brief:[],play:[placed],score:()=>0,result:()=>'',suspense:'Wait…'})}),seats,1)
    let now=0
    r.clock=()=>now
    r.startTimer()
    return {r,late(){now=1e6;assert.ok(r.expire())},send:(kind:string,seat:number,value:unknown)=>r.act(seat,kind+':1:0',value)}
  }
  const {r,late,send}=deal()
  assert.ok(send('step',1,['a','']))
  assert.ok(send('draft',1,'junk'))
  assert.equal(send('draft',1,['a','']),undefined)
  assert.deepEqual(r.view(1).step!.saved,['a',''])
  assert.ok(!JSON.stringify(r.view(2)).includes('saved'))
  assert.equal(send('draft',2,['c','d']),undefined)
  assert.equal(send('step',4,['e','f']),undefined)
  late()
  assert.deepEqual([...r.answers(placed)].sort(),[[1,['a','y']],[2,['c','d']],[3,['x','y']],[4,['e','f']]])
  assert.deepEqual([1,2,3,4].map(seat=>r.standIn(placed,seat)),[true,false,true,false])
  assert.ok(!('saved' in r.view(1).step!))
  // The TV keeps the points to itself for a moment.
  assert.ok(r.advance() && r.phase==='result' && r.held && r.view(1).wait)

  const other=deal()
  other.send('draft',1,['a',''])
  assert.ok(other.r.excuse([other.r.players[0]]))
  assert.deepEqual(other.r.answers(placed).get(1),['a','y'],'also for somebody the host went on without')
})

test('a ballot tells equal answers apart and refuses your own',()=>{
  const ballot=ballotStep({seconds:5}), prompt={question:'Q',options:['Same','Same','Other'],mine:1}
  assert.deepEqual([0,1,2,3,-1,'0',null].map(vote=>ballot.valid(vote,prompt)),[true,false,true,false,false,false,false])
  for(let n=0;n<6;n++) assert.ok(ballot.valid(ballot.sample!(prompt,n,[]),prompt))
})

test('the favourite: a point per vote, one more for the top, and lines that count the votes really cast',()=>{
  const play=(size:number,votes:(number|undefined)[])=>{
    const told=say.ask({question:'Q'}), {vote,rules}=favourite(told,mark,'Best?')
    const t=table([told,vote],size,rules)
    for(const {number:n} of t.seats) t.act(n,'A'+n)
    assert.ok(t.r.advance() && t.r.held && !t.r.pointless)
    t.open()
    assert.deepEqual(t.r.crowd.length,size)
    assert.ok(t.act(1,spot(t.r,1)),'not for yourself')
    votes.forEach((v,i)=>{if(v) assert.equal(t.act(i+1,spot(t.r,v)),undefined)})
    if(!t.r.ready) t.late()
    assert.ok(t.r.advance())
    return {result:t.r.result(),ending:t.r.rules.ending!(t.r),points:[...t.r.points().values()],tally:t.r.rules.tally!(2,t.r)}
  }
  assert.deepEqual(play(5,[2,1,2,2,2]),{result:'#2 P2 wins! Every single vote!',ending:'clean-sweep',points:[1,5,0,0,0],tally:'4 votes'})
  assert.deepEqual(play(5,[2,1,2,2,1]),{result:'#2 P2 wins! By a whisker!',ending:'winner',points:[2,4,0,0,0],tally:'3 votes'})
  assert.equal(play(6,[2,1,2,2,3,2]).result,'#2 P2 wins!')
  assert.equal(play(4,[2,1,2,2]).result,'#2 P2 wins!','nothing special at a small table')
  assert.equal(play(6,[2,1,2,2,2,undefined]).result,'#2 P2 wins! Every single vote!')
  assert.deepEqual(play(5,[2,1,1,2,3]),{result:'It’s a tie! Look for the gold cards.',ending:'tie',points:[3,3,1,0,0],tally:'2 votes'})
  assert.deepEqual(play(3,[]),{result:'No votes this round. No points awarded.',ending:undefined,points:[0,0,0],tally:'0 votes'})
})

test('two answers share the win without a pointless vote, unless a third person can judge',()=>{
  for(const back of [false,true]){
    const told=say.ask({question:'Q'}), {vote,rules}=favourite(told,mark,'Best?')
    const t=table([told,vote],3,rules)
    t.act(1,'A')
    t.act(2,'B')
    t.seats[2].online=false
    assert.ok(t.r.excuse([t.seats[2]]) && t.r.advance())
    assert.match(t.r.pointless!,/Only two/)
    t.seats[2].online=back
    if(back){
      assert.equal(t.r.pointless,undefined)
      t.open()
      for(const [seat,v] of [[1,2],[2,1],[3,1]]) assert.equal(t.act(seat,spot(t.r,v)),undefined)
      assert.ok(t.r.advance())
      assert.equal(t.r.result(),'#1 P1 wins!')
    } else {
      assert.ok(t.r.pass() && t.r.phase==='result')
      assert.match(t.r.result(),/both win/)
      assert.deepEqual([...t.r.points()],[[1,2],[2,2]])
      assert.equal(t.r.rules.ending!(t.r),undefined)
    }
  }
})
