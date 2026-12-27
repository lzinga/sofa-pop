import assert from 'node:assert/strict'
import test from 'node:test'
import { buzz, patterns } from '../src/extras/vibration'

test('vibration has a short pattern for each moment, and a game can change or silence one',()=>{
  const felt:unknown[]=[]
  const motor=(pattern:unknown)=>{felt.push(pattern);return true}
  buzz('question',{},motor)
  buzz('question',{question:[300]},motor)
  buzz('question',{question:false},motor)
  assert.deepEqual(felt,[patterns.question,[300]])
  for(const pattern of Object.values(patterns)) assert.ok(pattern.reduce((a,b)=>a+b)<=600,'short enough not to annoy')
})
