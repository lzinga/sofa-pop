import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { unseen } from '../core/unseen'
import { games } from '../src/catalog'

const cards=Array.from({length:12},(_,i)=>'Card '+i)
const take=(deal:()=>string,n:number)=>Array.from({length:n},deal)
function storage(setItem?:()=>void) {
  const saved=new Map<string,string>()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>saved.get(key) ?? null,setItem:setItem ?? ((key:string,value:string)=>saved.set(key,value))}})
  return saved
}
afterEach(()=>{Reflect.deleteProperty(globalThis,'localStorage')})

test('a reload goes on with the cards nobody has seen',()=>{
  storage()
  const first=take(unseen('demo',cards),7), second=take(unseen('demo',cards),5)
  assert.equal(new Set([...first,...second]).size,12)
  // Another deck keeps its own list.
  assert.equal(new Set(take(unseen('other',cards),12)).size,12)
})
test('a new pass leaves the latest cards for later',()=>{
  storage()
  const deal=unseen('demo',cards)
  let before=take(deal,12)
  for(let pass=0;pass<20;pass++) {
    const next=take(deal,12)
    assert.equal(new Set(next).size,12)
    assert.ok(!next.slice(0,9).some(card=>before.slice(-3).includes(card)))
    before=next
  }
})
test('changed prompts and broken storage do no harm',()=>{
  const saved=storage()
  take(unseen('demo',cards),12)
  assert.equal(unseen('demo',[...cards,'Brand new'])(),'Brand new')
  for(const bad of ['{','null','7','[]','{"seen":7}','{"seen":[1,null,"nope"],"late":"x"}']) {
    saved.set('sofa.seen.demo',bad)
    assert.equal(new Set(take(unseen('demo',cards),12)).size,12)
  }
  storage(()=>{throw Error('Full')})
  assert.equal(new Set(take(unseen('demo',cards),12)).size,12)
  assert.deepEqual(take(unseen('one',['Only']),3),['Only','Only','Only'])
})
test('cards can be objects',()=>{
  storage()
  const deal=unseen('objects',[{q:'a'},{q:'b'}],card=>card.q)
  assert.deepEqual([deal().q,deal().q].sort(),['a','b'])
})
test('every game remembers its prompts on the TV',()=>{
  for(const game of games) {
    if(!game.play) continue
    const saved=storage()
    game.play.deal({players:[1,2,3,4],names:new Map([1,2,3,4].map(n=>[n,'P'+n])),turn:1})
    assert.ok([...saved.keys()].some(key=>key.startsWith('sofa.seen.'+game.id)),game.title+' should deal with unseen()')
  }
})
