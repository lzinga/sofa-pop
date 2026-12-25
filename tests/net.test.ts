import { invite } from '../core/net/invite'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test, { mock } from 'node:test'
import type Peer from 'peerjs'
import { host, randomKey, Room, type Message } from '../core/net'

/** The TV's end of a phone connection. Like PeerJS, one that never opened closes without an event. */
class Wire extends EventEmitter {
  open=false
  closed=false
  serialization='binary'
  got:Message[]=[]
  send(m:Message){this.got.push(m)}
  close(){this.closed=true;if(this.open){this.open=false;this.emit('close')}}
}
class Signal extends EventEmitter {
  open=false
  disconnected=false
  destroyed=false
  retries=0
  reconnect(){this.disconnected=false;this.retries++}
  disconnect(){this.disconnected=true;this.open=false;this.emit('disconnected')}
  destroy(){this.destroyed=true}
  up(){this.open=true;this.emit('open')}
}
function tv(){
  mock.timers.enable({apis:['setInterval','setTimeout','Date'],now:1e6})
  // The way through the server stays shut here. relay.test.ts covers it.
  Object.assign(globalThis,{window:{removeEventListener(){}},location:{host:'localhost'},WebSocket:class { close(){} }})
  const room=new Room({id:'demo',maxPlayers:4},['One','Two','Three','Four'])
  const peer=new Signal(), said:string[]=[]
  const gate=host(room,{mode:'local'},()=>{},s=>said.push(s),peer as unknown as Peer)
  peer.up()
  return {room,peer,said,gate,
    phone(){const c=new Wire();peer.emit('connection',c);return c},
    hello(c:Wire,token:string){c.open=true;c.emit('data',{type:'hello',token,code:invite(room.code).proof})},
    done(){gate.close('replace');mock.timers.reset()}}
}

test('phones that never finish connecting do not keep others out',()=>{
  const t=tv()
  const stuck=Array.from({length:17},()=>t.phone())
  assert.deepEqual(stuck.map(c=>c.closed),[...Array(16).fill(false),true],'a full queue refuses one more')
  // Phones give a connection 12 seconds, so the TV must not be quicker.
  mock.timers.tick(12500)
  assert.ok(!stuck[0].closed)
  mock.timers.tick(5000)
  assert.ok(stuck.every(c=>c.closed))
  const good=t.phone(), token=randomKey()
  t.hello(good,token)
  assert.ok(!good.closed)
  assert.equal(good.got[0].type,'lobby')
  // Data from a connection the TV has given up on changes nothing.
  t.hello(stuck[0],randomKey())
  assert.equal(stuck[0].got.length,0)
  t.done()
})

test('signalling that comes back without a greeting is restarted and phones stay',()=>{
  const t=tv(), c=t.phone(), {peer}=t
  t.hello(c,randomKey())
  peer.disconnect()
  mock.timers.tick(2500)
  assert.equal(peer.retries,1)
  // The socket is up, but no OPEN arrives.
  for(let i=0;i<5;i++){c.emit('data',{type:'ping'});mock.timers.tick(2500)}
  assert.equal(peer.retries,2)
  peer.up()
  assert.equal(t.said.at(-1),'ready')
  for(let i=0;i<8;i++){c.emit('data',{type:'ping'});mock.timers.tick(2500)}
  assert.equal(peer.retries,2,'a healthy connection is left alone')
  // The Try again button takes the same way and never drops the phones.
  peer.disconnect()
  mock.timers.tick(2500)
  assert.equal(t.gate.resume(),true)
  assert.ok(peer.disconnected && !peer.destroyed && !c.closed)
  t.done()
})

test('a public signaling ID is not a join credential and snapshots omit the invite',()=>{
  const t=tv()
  try {
    const ticket=invite(t.room.code)
    const bad=t.phone()
    bad.open=true
    bad.emit('data',{type:'hello',token:randomKey(),code:ticket.route})
    assert.ok(bad.closed && !bad.got.length)
    const good=t.phone()
    t.hello(good,randomKey())
    assert.ok(good.got.length && !JSON.stringify(good.got).includes(t.room.code))
    assert.ok(!JSON.stringify(good.got).includes(ticket.proof))
  } finally { t.done() }
})
