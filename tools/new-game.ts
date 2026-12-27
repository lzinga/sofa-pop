import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { drawCast } from './rosters'

const cast=['Pip','Dot','Gus','Bea','Moe','Fay','Ned','Zuzu']

const json=(value:unknown)=>JSON.stringify(value,null,2)+'\n'

function files(id:string,title:string):Record<string,string> {
  return {
    'game.json':json({
      id,title,
      hook:'Write a funny answer, then vote for the best one!',
      minPlayers:3,maxPlayers:8,minutes:[5,10],rounds:3,
      accent:'#b58cff',
      status:'lobby',
      role:'character',
      network:{capabilities:['actions','private']},
      cast:cast.map(name=>({name,id:name.toLowerCase(),motion:'cheer'})),
      steps:[
        {icon:'✏️',title:'Write',text:'Everybody answers the same silly question.'},
        {icon:'🗳️',title:'Vote',text:'Pick your favorite. You can’t pick your own.'},
        {icon:'🏆',title:'Win',text:'Every vote is a point!'}
      ],
      scoring:'1 point for every vote you get.'
    }),
    'game.ts':`import type { LobbyGame } from '../../core/game'
import manifest from './game.json'
import { round } from './round'

export const game:LobbyGame = {...manifest,play:round,lobby:{
  host:tv=>({ action(seat,action){
    if(action!=='cheer') return 'Choose a reaction.'
    tv.react(seat,'cheer')
  }}),
  buttons:()=>[{label:'Woohoo!',action:'cheer',value:true,cooldownMs:1200}]
}}
`,
    'scenes.ts':`import { gamePages } from '../../src/quickGame'
import { game } from './game'

// The title screen and the lobby. The colors are the middle and the edge of the background.
export const tv=gamePages(game,{colors:['#7a4fd0','#2a1552']})
`,
    'prompts.ts':`export const questions=[
  'What would a dog say in a job interview?',
  'What is the worst thing to find in your soup?',
  'What do teachers do at night?',
  'What should never be sold in a vending machine?',
  'What is the real reason dinosaurs disappeared?',
  'What is a terrible name for a boat?'
]
`,
    'round.tsx':`import { shuffle } from '../../core/deck'
import { defineRound } from '../../core/steps/step'
import { textStep } from '../../core/steps/text'
import { voteStep } from '../../core/steps/vote'
import { unseen } from '../../core/unseen'
import { view } from '../../core/view'
import { questions } from './prompts'

const write=textStep({seconds:60,limit:60,placeholder:'Your answer',button:'Send'})
const vote=voteStep({seconds:30})

// The TV remembers what it asked, so nothing repeats until every question has been used.
const next=unseen('${id}',questions)

export const round=defineRound({
  // Every step the game uses. Phones find their controls by these names.
  steps:{write,vote},
  // Runs on the TV for each round. Secrets are safe in here: a phone only gets its own prompt.
  deal({players}) {
    const question=next(), order=shuffle(players)
    const written=write.ask({question},{title:question,coach:'Answer on your phone. Keep it secret!'})
    const voted=vote.ask((seat,r)=>({
      question:'Which one is the best?',
      // Somebody who ran out of time has no answer, and nobody votes for themselves.
      entries:order.filter(n=>n!==seat && r.answers(written).has(n)).map(n=>({seat:n,label:r.answers(written).get(n)!}))
    }),{
      // Only people with something to choose from.
      who:r=>players.filter(seat=>[...r.answers(written).keys()].some(n=>n!==seat)),
      title:question,coach:'Vote on your phone!',
      // What the TV shows while people vote.
      show:view(r=><ol class="answers">
        {order.filter(n=>r.answers(written).has(n)).map(n=><li>{r.answers(written).get(n)}</li>)}
      </ol>)
    })
    return {
      title:question,
      brief:['✏️ Write the funniest answer you can think of.','🗳️ Then vote for your favorite.'],
      play:[written,voted],
      // Shown next to the points at the end of the round.
      gallery:written,
      score:(seat,r)=>[...r.answers(voted).values()].filter(choice=>choice===seat).length,
      result(r) {
        const best=r.mostVoted(voted)
        return !r.answers(voted).size?'No votes at all!':best===undefined?'It’s a tie!':r.name(best)+' wins this round!'
      }
    }
  }
})
`,
    'round.scss':`// The TV. Everything in here is only for this game. $ink, $cream and phase() come from src/kit.scss.

.answers {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.6vh;
  width: 84vw;

  li {
    background: $cream;
    color: $ink;
    border-radius: 1.8vh;
    padding: 1.6vh 1.6vw;
    font: 3.4vh/1.15 Lilita;
    overflow-wrap: anywhere;
    box-shadow: 0 .6vh #170b2e;
  }
}
`,
    'backdrop.tsx':`/** The scene behind the title screen, the lobby and the rounds. Style it in backdrop.scss. */
export const Backdrop=()=><>{Array.from({length:12},(_,i)=><i class="bubble" style={{'--i':i,left:i*37 % 100+'cqw',top:i*23 % 90+'cqh'}}/>)}</>
`,
    'backdrop.scss':`// Sizes are in cqw and cqh, a hundredth of the width and height of the scene.
background: linear-gradient(145deg, #7a4fd0, #2a1552);

.bubble {
  width: calc(5cqh + var(--i) * .8cqh);
  aspect-ratio: 1;
  border: .5cqh solid #fff;
  border-radius: 50%;
  opacity: .14;
}
@include motion { .bubble { animation: ${id}-float calc(14s + var(--i) * 1.3s) calc(var(--i) * -2.9s) linear infinite } }
@keyframes ${id}-float { from { translate: 0 110cqh } to { translate: 0 -110cqh } }
`,
    'phone.scss':`// The phones. The shared look is in src/phone.css.
h2 { font-size: clamp(22px, 6.4vw, 30px) }
`,
    'roster.ts':`import type { Roster } from '../../tools/rosters'

const colors=[0xffc928,0xff5b4d,0x35c987,0xff9ec4,0x28bfe0,0xff8f3a,0x9a63e8,0xb5e04a]

/** Draws the characters in game.json and their join sounds. Run npx tsx tools/rosters.ts ${id} after a change. */
export const roster:Roster={
  frequency:196,
  decay:12,
  tone:phase=>.8*Math.sin(phase)+.2*Math.sin(phase*2),
  draw(i,{ink,cream,oval,line,sticker,eye}) {
    for(const side of [-1,1]) {
      line([[75+side*28,92],[75+side*52,side>0?72:106]],4,ink)
      oval(75+side*54,side>0?66:110,8,8,cream,3)
      line([[75+side*14,118],[75+side*16,138]],5,ink)
      oval(75+side*21,140,13,7,ink)
    }
    if(i%4===0) oval(75,76,44,48,colors[i],3)
    else if(i%4===1) sticker([[36,34],[114,34],[114,122],[36,122]],colors[i])
    else if(i%4===2) sticker([[75,16],[122,122],[28,122]],colors[i])
    else sticker([[75,20],[118,48],[118,98],[75,126],[32,98],[32,48]],colors[i])
    eye(60,12)
    eye(91,12)
    if(i%2) line([[62,94],[70,101],[82,101],[90,94]],3.5,ink)
    else {
      oval(75,98,13,9,ink)
      oval(75,102,7,3,0xff6d8a)
    }
  }
}
`,
    'README.md':`# ${title}

Made with \`npm run new-game\`. For 3 to 8 players.

1. Everybody answers the same question. 60 seconds.
2. Everybody votes for a favorite. 30 seconds.
3. One point per vote. Three rounds.

## Make it yours

- \`round.ts\`: the steps, their order, the points and what the TV shows.
- \`prompts.ts\`: the questions.
- \`game.json\`: hook, players, minutes, colors, characters and the rules on the TV.
- \`roster.ts\`: the characters. Run \`npx tsx tools/rosters.ts ${id}\` afterwards.
- \`art/cover.png\`: the shelf picture, 808 by 541 pixels.

\`npm run test:rules\` plays full matches of this game.
`
  }
}

/** Three of the characters on the colors of the game, until somebody makes real art. */
function cover(base:string) {
  const image=new PNG({width:808,height:541}), [top,bottom]=[[122,79,208],[42,21,82]]
  for(let y=0;y<image.height;y++) for(let x=0;x<image.width;x++) {
    const mix=(x/image.width+y/image.height)/2
    image.data.set([...top.map((c,i)=>Math.round(c+(bottom[i]-c)*mix)),255],(y*image.width+x)*4)
  }
  for(const [i,left,size] of [[1,30,250],[2,528,250],[0,244,320]]) {
    const actor=PNG.sync.read(fs.readFileSync(path.join(base,'art/cast',cast[i].toLowerCase()+'.png')))
    const y0=470-size
    for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
      const from=(Math.floor(y*actor.height/size)*actor.width+Math.floor(x*actor.width/size))*4
      const to=((y0+y)*image.width+left+x)*4, alpha=actor.data[from+3]/255
      for(let c=0;c<3;c++) image.data[to+c]=Math.round(actor.data[from+c]*alpha+image.data[to+c]*(1-alpha))
    }
  }
  fs.writeFileSync(path.join(base,'art/cover.png'),PNG.sync.write(image))
}

/** Writes a small game that already plays: everybody writes, then everybody votes. */
export function newGame(games:string,id:string,title:string) {
  if(!/^[a-z][a-z0-9-]*$/.test(id) || ['home','shelf','loading','constructor'].includes(id))
    throw Error('Use lowercase letters, digits and dashes for the ID, for example: npm run new-game -- space-chefs "Space Chefs"')
  if(!title.trim()) throw Error('Give the game a title.')
  const base=path.join(games,id)
  if(fs.existsSync(base)) throw Error('games/'+id+' already exists.')
  fs.mkdirSync(base,{recursive:true})
  for(const [name,text] of Object.entries(files(id,title.trim()))) fs.writeFileSync(path.join(base,name),text)
  drawCast(base)
  cover(base)
  return base
}

if(require.main===module) {
  const [id='',title=id.split('-').filter(Boolean).map(w=>w[0].toUpperCase()+w.slice(1)).join(' ')]=process.argv.slice(2)
  try { newGame(path.resolve(__dirname,'../games'),id,title) }
  catch(e) { console.error((e as Error).message); process.exit(1) }
  require('./register')
  console.log('\nMade games/'+id+'. Run npm start and pick '+title+' to play it. Then change round.tsx and prompts.ts.')
}
