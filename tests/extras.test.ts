import assert from 'node:assert/strict'
import test, { afterEach } from 'node:test'
import { extrasFor, onPhone, onTV, switches, useExtras, type Extra } from '../core/extras'
import type { LobbyGame } from '../core/game'

const game=(extras?:LobbyGame['extras'])=>({id:'demo',extras}) as LobbyGame
const stored=new Map<string,string>()
Object.assign(globalThis,{localStorage:{getItem:(k:string)=>stored.get(k) ?? null,setItem:(k:string,v:string)=>stored.set(k,v)}})
afterEach(()=>{ useExtras({}); stored.clear() })

test('an extra hears the phone and the TV, and a game can leave it out or change it',()=>{
  const heard:unknown[]=[]
  const bell:Extra={phone:(moment,{options})=>{heard.push(['phone',moment,options])},tv:(moment,{actor})=>{heard.push(['tv',moment,actor])}}
  useExtras({bell})
  onPhone(game(),'question')
  onTV(game({bell:{loud:1}}),'sent',{} as HTMLElement,true,3)
  onPhone(game({bell:{loud:1}}),'sent')
  onPhone(game({bell:false}),'sent')
  onTV(game({bell:false}),'win',{} as HTMLElement,true)
  assert.deepEqual(heard,[['phone','question',{}],['tv','sent',3],['phone','sent',{loud:1}]])
  assert.deepEqual(extrasFor(game({bell:false})),[])
})

test('a broken extra never stops the game or the other extras',t=>{
  t.mock.method(console,'warn',()=>{})
  let rang=0
  const oops=()=>{ throw Error('oops') }
  useExtras({broken:{phone:oops,tv:oops},bell:{phone:()=>{rang++},tv:()=>()=>{rang++}}})
  onPhone(game(),'question')
  onTV(game(),'win',{} as HTMLElement,true)()
  assert.equal(rang,2)
})

test('a player can switch an extra off on their own phone, and it is remembered',()=>{
  let rang=0
  useExtras({bell:{label:'Bell',phone:()=>{rang++}},quiet:{phone(){}},absent:{label:'Absent',available:()=>false,phone(){}}})
  assert.deepEqual(switches(game()).map(s=>[s.label,s.on]),[['Bell',true]])
  switches(game())[0].toggle()
  onPhone(game(),'question')
  assert.equal(rang,0)
  assert.equal(switches(game())[0].on,false)
  switches(game())[0].toggle()
  onPhone(game(),'question')
  assert.equal(rang,1)
  assert.deepEqual(switches(game({bell:false})),[])
})
