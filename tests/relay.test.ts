import { invite } from '../core/net/invite'
import assert from 'node:assert/strict'
import { EventEmitter, once } from 'node:events'
import type { AddressInfo } from 'node:net'
import type { Socket } from 'node:net'
import os from 'node:os'
import test, { after } from 'node:test'
import type Peer from 'peerjs'
import { util } from 'peerjs'
import { WebSocket, type ClientOptions } from 'ws'
import { host, randomKey, Room } from '../core/net'
import { relayHost, relayPhone, type RelayLink } from '../core/net/relay'
import { localServer } from '../tools/lan'
import { relayLimits } from '../tools/relay'

// The signaling library never stops its own timers, which would keep this file running for ever.
const timers:NodeJS.Timeout[]=[], {setTimeout:later}=globalThis
globalThis.setTimeout=Object.assign((...args:Parameters<typeof later>)=>{const timer=later(...args);timers.push(timer);return timer},later) as typeof later
after(()=>timers.forEach(clearTimeout))

const pause=(ms:number)=>new Promise(done=>setTimeout(done,ms))
async function until(what:string,check:()=>unknown,ms=8000) {
  for(const end=Date.now()+ms;!check();await pause(15)) assert.ok(Date.now()<end,'Waited for '+what)
}
/** A real server, and browser sockets that claim to come from the TV's page or from a phone's. */
async function setup() {
  const server=localServer(os.tmpdir(),false), raw=new Set<Socket>()
  server.on('connection',s=>{raw.add(s);s.on('close',()=>raw.delete(s))})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const port=(server.address() as AddressInfo).port
  const {origin}=await (await fetch('http://localhost:'+port+'/discovery').catch(()=>fetch('http://127.0.0.1:'+port+'/discovery',{headers:{host:'localhost:'+port}}))).json()
  const phoneHost=new URL(origin).host, tvHost='localhost:'+port
  const made:WebSocket[]=[]
  const dial=(path:string,name:string,origin='http://'+name,localAddress?:string)=>{
    path=path.replace(/room=([A-Z]{6})(?=&|$)/,(_,code)=>'room='+invite(code).route)
    const ws=new WebSocket('ws://127.0.0.1:'+port+path,{origin,headers:{host:name},localAddress} as ClientOptions)
    ws.on('error',()=>{})
    made.push(ws)
    return ws
  }
  let page=tvHost
  Object.assign(globalThis,{window:{removeEventListener(){}},location:{get host(){return page}},
    WebSocket:function(url:string){return dial(url.slice(url.indexOf('/relay')),page)}})
  const as=<T>(name:string,run:()=>T)=>{page=name;try{return run()}finally{page=tvHost}}
  return {server,port,phoneHost,tvHost,dial,
    phone:(code:string)=>as(phoneHost,()=>relayPhone(code)),
    drop(){for(const s of raw)s.destroy()},
    async done(){for(const ws of made)ws.terminate();for(const s of raw)s.destroy();server.close();await once(server,'close')}}
}
type Box=Awaited<ReturnType<typeof setup>>
/** Whether the server lets this socket in. */
async function admitted(ws:WebSocket) {
  return new Promise<boolean>(done=>{ws.on('open',()=>done(true));ws.on('close',()=>done(false))})
}
const register=async (box:Box,code:string)=>{
  const tv=box.dial('/relay?room='+code+'&tv=1',box.tvHost)
  await once(tv,'message')
  return tv
}

test('only the TV computer registers a room, and foreign pages and hosts stay out',async ()=>{
  const box=await setup(), {dial,phoneHost,tvHost}=box
  try {
    const code='ABCDEF', tv=await register(box,code)
    for(const [why,ws] of Object.entries({
      'a phone as the TV':dial('/relay?room='+code+'&tv=1',phoneHost),
      'a phone as the TV of a new room':dial('/relay?room=GHJKLM&tv=1',phoneHost),
      'another host name':dial('/relay?room='+code,'other.local:'+box.port),
      'another page':dial('/relay?room='+code+'&tv=1',tvHost,'http://example.com'),
      'a page on another port':dial('/relay?room='+code+'&tv=1',tvHost,'http://localhost:1'),
      'a bad code':dial('/relay?room=ABC',phoneHost),
      'another path':dial('/other',phoneHost),
      'signalling for another page':dial('/signal/peerjs?key=peerjs&id=a&token=b',phoneHost,'http://example.com'),
      'signalling for another host':dial('/signal/peerjs?key=peerjs&id=a&token=b','other.local:'+box.port)
    })) assert.equal(await admitted(ws),false,why)
    assert.equal(tv.readyState,tv.OPEN)
    // Signalling still works on the same server.
    const signal=dial('/signal/peerjs?key=peerjs&id=someone&token=b',phoneHost)
    assert.match(String((await once(signal,'message'))[0]),/OPEN/)
    // Nobody at home: an ordinary close, without the greeting.
    const lost=dial('/relay?room=GHJKLM',phoneHost)
    lost.on('message',()=>assert.fail('No TV, no greeting'))
    assert.equal((await once(lost,'close'))[0],4004)
  } finally { await box.done() }
})

test('messages arrive unchanged in both directions, and oversized ones do not',async ()=>{
  const box=await setup()
  try {
    const links:RelayLink[]=[], got:unknown[]=[], back:unknown[]=[]
    const tv=relayHost('ABCDEF',l=>{links.push(l);l.on('data',v=>got.push(v))})
    await pause(150)
    const phone=box.phone('ABCDEF')
    phone.on('data',v=>back.push(v))
    phone.on('open',()=>{
      phone.send({type:'action',action:'write:1',value:'data:image/jpeg;base64,'+'A'.repeat(65000)+'\nHé 🐈'})
      phone.send({type:'action',value:new Uint8Array([0,255,7]),n:-1.5,none:null})
    })
    await until('both messages',()=>got.length===2)
    assert.deepEqual(got[0],{type:'action',action:'write:1',value:'data:image/jpeg;base64,'+'A'.repeat(65000)+'\nHé 🐈'})
    const second=got[1] as {value:ArrayBuffer;n:number;none:null}
    assert.deepEqual([...new Uint8Array(second.value)],[0,255,7])
    assert.equal(second.n,-1.5)
    links[0].send({type:'lobby',seats:[1,2],text:'Ünï'})
    await until('the answer',()=>back.length)
    assert.deepEqual(back[0],{type:'lobby',seats:[1,2],text:'Ünï'})
    let closed=0
    links[0].on('close',()=>closed++)
    phone.on('close',()=>closed++)
    phone.send({value:'x'.repeat(relayLimits.message)})
    await until('both ends to close',()=>closed===2)
    assert.equal(got.length,2)
    tv.close()
  } finally { await box.done() }
})

test('a full room refuses one more phone, and phones cannot reach each other',async ()=>{
  const box=await setup()
  try {
    const tv=await register(box,'ABCDEF')
    let gone=0
    tv.on('message',(data,binary)=>{if(!binary && JSON.parse(String(data)).close)gone++})
    const all=Array.from({length:relayLimits.phones},()=>box.dial('/relay?room=ABCDEF',box.phoneHost))
    await Promise.all(all.map(p=>once(p,'message')))
    assert.equal((await once(box.dial('/relay?room=ABCDEF',box.phoneHost),'close'))[0],1013)
    all[1].on('message',()=>assert.fail('A phone heard another one'))
    const frames:Buffer[]=[]
    tv.on('message',(data,binary)=>{if(binary)frames.push(data as Buffer)})
    all[0].send(Buffer.from([0,0,0,2,9]))
    await until('the frame',()=>frames.length)
    assert.deepEqual([...frames[0]],[0,0,0,1,0,0,0,2,9],'The number a phone writes is only content')
    await pause(100)
    for(const p of all) p.terminate()
    await until('free places',()=>gone===all.length)
    const greedy=Array.from({length:relayLimits.each+1},()=>box.dial('/relay?room=ABCDEF',box.phoneHost,undefined,'127.0.0.2'))
    const [code]=await Promise.race(greedy.map(p=>once(p,'close')))
    assert.equal(code,1013,'One phone cannot take every place')
  } finally { await box.done() }
})

test('a phone keeps its seat on the relay through a dropped network and a restart',async ()=>{
  const box=await setup()
  const peer=Object.assign(new EventEmitter(),{open:true,destroy(){},reconnect(){}})
  const room=new Room({id:'demo',maxPlayers:4},['One','Two','Three','Four'])
  const gate=host(room,{mode:'local'},()=>{},()=>{},peer as unknown as Peer)
  try {
    const token=randomKey(), seen:Record<string,unknown>[]=[]
    async function join() {
      for(let i=0;i<40;i++) {
        const link=box.phone(room.code)
        const ready=await new Promise<boolean>(done=>{link.on('open',()=>done(true));link.on('close',()=>done(false))})
        if(ready) {
          link.on('data',v=>seen.push(v as Record<string,unknown>))
          link.send({type:'hello',token,code:invite(room.code).proof})
          await until('the lobby',()=>seen.length)
          return link
        }
        await pause(150)
      }
      assert.fail('No way in')
    }
    const first=await join()
    first.send({type:'join',i:1,name:'Nana'})
    await until('a seat',()=>room.seats[0]?.online)
    box.drop()
    await until('the TV to notice',()=>!room.seats[0].online)
    seen.length=0
    const second=await join()
    await until('the seat again',()=>room.seats[0].online)
    // The same phone on a new connection replaces the old one, once.
    seen.length=0
    const third=await join()
    await until('the old connection to close',()=>!second.open)
    await pause(200)
    assert.ok(third.open && room.seats.length===1 && room.seats[0].online)
    // The server goes away and comes back.
    box.server.close()
    box.drop()
    await once(box.server,'close')
    await pause(300)
    box.server.listen(box.port,'127.0.0.1')
    await once(box.server,'listening')
    seen.length=0
    await join()
    await until('the seat after a restart',()=>room.seats[0].online)
    assert.equal(room.seats.length,1)
    seen.length=0
    gate.close('end')
    await until('the end',()=>seen.some(m=>m.type==='closed'))
  } finally { gate.close('replace'); await box.done() }
})

test('dead sockets are dropped',async ()=>{
  const before=relayLimits.beat
  relayLimits.beat=60
  const box=await setup()
  try {
    const tv=await register(box,'ABCDEF')
    const phone=box.dial('/relay?room=ABCDEF',box.phoneHost)
    await once(phone,'message')
    // Stops reading, so it never answers a ping.
    phone.pause()
    const gone=await new Promise<number>(done=>tv.on('message',d=>{const id=JSON.parse(String(d)).close;if(id)done(id)}))
    assert.equal(gone,1)
    assert.equal(tv.readyState,tv.OPEN)
  } finally { relayLimits.beat=before; await box.done() }
})

test('packed messages match a direct connection',()=>{
  const pack=util.pack({a:undefined,b:[1,'x']})
  assert.deepEqual(util.unpack(pack as ArrayBuffer),{a:null,b:[1,'x']})
})
