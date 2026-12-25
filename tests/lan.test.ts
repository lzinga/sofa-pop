import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { mock } from 'node:test'
import { answer, discover, savedName } from '../tools/lan'

const name='sofapop-test.local', address='tv-address'

test('phones that look up the TV from an ordinary port get a direct reply, also when there is no such address',()=>{
  const ask=(type:string,port:number,wanted=name)=>answer({id:7,questions:[{name:wanted,type}]},port,name,address)
  const a=ask('A',40000,'SofaPop-Test.local')
  assert.ok(a.announce)
  assert.equal(a.direct?.id,7)
  assert.equal(a.direct?.questions[0].name,'SofaPop-Test.local','the question comes back unchanged')
  assert.equal(a.direct?.answers[0].data,address)
  for(const type of ['AAAA','UNKNOWN_65']){
    const none=ask(type,40000)
    assert.deepEqual(none.direct,{id:7,questions:[{name,type}],answers:[]})
    assert.equal(none.announce,false)
    assert.equal(ask(type,5353).direct,undefined)
  }
  assert.deepEqual(ask('A',5353),{announce:true,direct:undefined})
  for(const other of [ask('A',40000,'printer.local'),ask('TXT',40000)]) assert.deepEqual(other,{announce:false,direct:undefined})
})

test('the link follows the laptop to another network and back',()=>{
  mock.timers.enable({apis:['setInterval']})
  let lan:{address:string}|undefined, ready=false
  const log:string[]=[]
  const reports:((ready:boolean)=>void)[]=[]
  const dns=discover(name,on=>{ready=on},()=>lan,(_,{address},available)=>{
    log.push('+'+address)
    reports.push(available)
    available(true)
    return ()=>log.push('-'+address)
  },1000)
  assert.equal(ready,false,'started before the Wi-Fi')
  const go=(to:string|undefined)=>{lan=to?{address:to}:undefined;mock.timers.tick(1000);return ready}
  assert.ok(go('one'))
  assert.ok(go('one'))
  assert.equal(go(undefined),false)
  assert.ok(go('one'))
  assert.ok(go('two'))
  assert.deepEqual(log,['+one','-one','+one','-one','+two'])
  reports[0](false)
  assert.ok(ready,'an old responder has no say')
  reports[2](false)
  assert.equal(ready,false)
  mock.timers.tick(1000)
  assert.ok(ready,'an error is retried')
  dns.destroy()
  assert.equal(log.at(-1),'-two')
  mock.timers.reset()
})

test('the TV keeps its name across restarts',()=>{
  const dir=mkdtempSync(path.join(os.tmpdir(),'sofapop-')), file=path.join(dir,'name')
  try {
    const first=savedName(file)
    assert.match(first,/^[a-f0-9]{4}$/)
    assert.equal(savedName(file),first)
    writeFileSync(file,'not a name')
    assert.match(savedName(file),/^[a-f0-9]{4}$/)
    assert.match(savedName(path.join(dir,'missing','name')),/^[a-f0-9]{4}$/)
  } finally { rmSync(dir,{recursive:true}) }
})
