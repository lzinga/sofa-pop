import assert from 'node:assert/strict'
import test from 'node:test'
import { LiveInputs } from '../core/live'
import { Room } from '../core/net/room'

test('live input belongs to a connected seat and a single play session',()=>{
  const room=new Room({id:'example',maxPlayers:3},['One','Two','Three'])
  for(const [i,token] of ['a','b'].entries())assert.equal(room.act(token,{type:'join',i,name:''}),undefined)
  let now=0
  room.live=new LiveInputs('run',()=>now)
  assert.ok(room.view('a').playing && room.view('a').locked)
  assert.equal(room.view('a').round,undefined)
  assert.equal(room.view('a').live,'run')
  assert.equal(room.view('guest').live,undefined)
  assert.ok(room.act('guest',{type:'join',i:2,name:''}))
  assert.ok(room.act('a',{type:'leave'}))
  room.input('guest','run',[1])
  room.input('a','old',[1])
  for(const bad of [[Infinity],[NaN],['1'],{},Array(17).fill(0)])room.input('a','run',bad)
  assert.deepEqual(room.live.read(1),[])
  room.input('a','run',[0.42,-1])
  room.input('b','run',[1])
  assert.deepEqual(room.live.read(1),[0.42,-1])
  assert.ok(!JSON.stringify(room.view('b')).includes('0.42'))
  room.presence('a',false)
  room.input('a','run',[1])
  room.presence('a',true)
  assert.deepEqual(room.live.read(1),[])
  assert.deepEqual(room.live.read(2),[1])
  now=350
  assert.deepEqual(room.live.read(2),[])
  room.input('b','run',[1])
  room.input('b','run',[])
  assert.deepEqual(room.live.read(2),[])
  room.live=undefined
  assert.ok(!room.view('a').playing)
  assert.equal(room.act('guest',{type:'join',i:2,name:''}),undefined)
})
