import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test, { after } from 'node:test'
import { styles, type Sheet } from '../tools/styles'

const root=fs.mkdtempSync(path.join(os.tmpdir(),'sofa-styles-'))
after(()=>fs.rmSync(root,{recursive:true,force:true}))
fs.mkdirSync(path.join(root,'src'))
fs.copyFileSync(path.resolve(__dirname,'../src/kit.scss'),path.join(root,'src/kit.scss'))
for(const sheet of ['round','phone']) fs.writeFileSync(path.join(root,'src',sheet+'.css'),'/* shared */\n')

let count=0
/** The sheet of one made-up game, from its files. */
function made(files:Record<string,string>,sheet:Sheet='round',more:string[]=[]) {
  const id='game-'+ ++count
  for(const [name,text] of Object.entries(files)) {
    const file=path.join(root,'games',id,name)
    fs.mkdirSync(path.dirname(file),{recursive:true})
    fs.writeFileSync(file,text)
  }
  // On one line, so spacing does not matter below.
  return {id,css:()=>styles(root,sheet,[...more,id]).replace(/\s+/g,' ')}
}

test('a game never writes its own name',()=>{
  const {id,css}=made({'round.scss':'background: $cream;\n.card { b { color: $ink } }\n&.dense h1 { font-size: 4vh }'})
  const out=css(), scope='#partyRound[data-game='+id+']'
  assert.match(out,/^\/\* shared \*\//)
  for(const rule of [' { background: #fff0d3; }',' .card b { color: #31162f; }','.dense h1 { font-size: 4vh; }'])
    assert.ok(out.includes(scope+rule),scope+rule)
})

test('phone styles belong to the phone panel, and page reaches the background around it',()=>{
  const {id,css}=made({'phone.scss':'h2 { margin: 0 }\n@include page { background: red }'},'phone')
  assert.ok(css().includes('#round[data-game='+id+'] h2 { margin: 0; }'))
  assert.ok(css().includes(' body:has(#round[data-game='+id+']:not([hidden])) { background: red; }'))
})

test('phase, step and motion limit styles to a moment',()=>{
  const {id,css}=made({'round.scss':'@include phase(vote, result) { h1 { margin: 0 } }\n@include step(pick) { gap: 1vh }\n@include motion { b { animation: spin 1s } }\n@keyframes spin { to { rotate: 1turn } }'})
  const s='#partyRound[data-game='+id+']', out=css()
  assert.ok(out.includes(s+'[data-phase=vote] h1, '+s+'[data-phase=result] h1 { margin: 0; }'))
  assert.ok(out.includes(s+'[data-step=pick] { gap: 1vh; }'))
  assert.ok(out.includes('@media (prefers-reduced-motion: no-preference) { '+s+'.motion b { animation: spin 1s; } }'))
  assert.ok(out.includes(' @keyframes spin { to {'),'animations stay outside the scope')
})

test('a long sheet can be split, and theme.scss is shared by every part',()=>{
  const {id,css}=made({'theme.scss':'$pink: #ff377b;\n@mixin big { font-size: 9vh }','round.scss':'h1 { color: $pink }',
    'round/b-cards.scss':'.card { color: $pink; background: $cream }','round/a-title.scss':'h1 { @include big }','phone.scss':'h2 { color: $pink }'})
  const out=css(), at=(text:string)=>{const i=out.indexOf(text);assert.ok(i>=0,text);return i}
  // The main sheet first, then the parts by name.
  assert.ok(at('h1 { color: #ff377b; }')<at('h1 { font-size: 9vh; }') && at('h1 { font-size: 9vh; }')<at('.card { color: #ff377b; background: #fff0d3; }'))
  assert.match(styles(root,'phone',[id]),/#ff377b/)
})

test('parts work without a main sheet',()=>{
  assert.ok(made({'round/cards.scss':'.card { margin: 0 }'}).css().includes('.card { margin: 0; }'))
})

test('a mistake names the file and the line',()=>{
  assert.throws(made({'round.scss':'h1 {\n  color: $inkk;\n}'}).css,/Undefined variable[\s\S]*round\.scss 2:/)
  assert.throws(made({'round.scss':'','round/cards.scss':'\n\nb { color: $nope }'}).css,/round[\\/]cards\.scss 3:/)
  assert.throws(made({'theme.scss':'\n$a: $nope;','round.scss':'b { color: $a }'}).css,/theme\.scss 2:/)
})

test('plain css still works, but not beside scss',()=>{
  assert.ok(made({'round.css':'.old { margin: 0 }'}).css().includes('.old { margin: 0 }'))
  assert.throws(made({'round.css':'','round.scss':''}).css,/both round\.css and round\.scss/)
  assert.throws(made({'round.css':'','round/a.scss':''}).css,/both round\.css and round\/a\.scss/)
  assert.throws(made({'round.scss':'','round/a.css':''}).css,/round\/a\.css.*\.scss/)
})

test('two games cannot use one name for different animations',()=>{
  const first=made({'round.scss':'@keyframes pop { to { opacity: 0 } }'})
  assert.throws(made({'round.scss':'@keyframes pop { to { opacity: 1 } }'},'round',[first.id]).css,/pop.*game-/)
})

test('a backdrop never shares a class with the menus it stands behind',()=>{
  fs.writeFileSync(path.join(root,'src/backdrop.scss'),'')
  fs.writeFileSync(path.join(root,'src/menu.scss'),'#menu .room { width: 9rem }')
  assert.ok(made({'backdrop.scss':'@include phase(result) { .cloud { left: 0 } }'},'backdrop').css().includes('[data-phase=result] .cloud {'))
  assert.throws(made({'backdrop.scss':'.room { left: 0 }'},'backdrop').css,/same class: room$/)
  assert.throws(made({'backdrop.scss':'.lamp { left: 0 }','menu.scss':'.lamp { top: 0 }'},'backdrop').css,/same class: lamp$/)
})
