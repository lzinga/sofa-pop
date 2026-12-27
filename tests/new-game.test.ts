import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test, { after } from 'node:test'
import { newGame } from '../tools/new-game'
import { styles } from '../tools/styles'
import { playthrough } from './playthrough'

// The starter lives beside links to the real engine, so its imports work as they would in games/.
const root=path.resolve(__dirname,'..'), work=fs.mkdtempSync(path.join(root,'.preview-starter-'))
after(()=>fs.rmSync(work,{recursive:true,force:true}))
for(const dir of ['core','src','tools']) fs.symlinkSync(path.join(root,dir),path.join(work,dir),'junction')
const games=path.join(work,'games')
fs.mkdirSync(games)
for(const id of fs.readdirSync(path.join(root,'games'))) fs.symlinkSync(path.join(root,'games',id),path.join(games,id),'junction')
const base=newGame(games,'space-chefs','Chef\'s "Space"')

playthrough(require(path.join(base,'game.ts')).game)

test('a new game passes the type check',()=>{
  fs.writeFileSync(path.join(work,'tsconfig.json'),JSON.stringify({extends:'../tsconfig.json',include:['games/space-chefs']}))
  execFileSync(process.execPath,[path.join(root,'node_modules/typescript/bin/tsc'),'-p',work],{encoding:'utf8',stdio:'pipe'})
})

test('the styles of a new game are its own',()=>{
  assert.ok(styles(work,'round',['space-chefs']).includes('#partyRound[data-game=space-chefs] .answers li {'))
  assert.ok(styles(work,'backdrop',['space-chefs']).includes('.backdrop[data-game=space-chefs] .bubble {'))
  assert.ok(styles(work,'phone',['space-chefs']).includes('#round[data-game=space-chefs] h2 {'))
})

test('a new game never replaces one and needs a proper ID',()=>{
  assert.throws(()=>newGame(games,'space-chefs','Again'),/already exists/)
  for(const id of ['','Space','../x','shelf','1st']) assert.throws(()=>newGame(games,id,'X'),/lowercase/)
  assert.throws(()=>newGame(games,'empty',' '),/title/)
})
