import { shuffle } from '../../core/deck'
import { letter, choiceStep } from '../../core/steps/choice'
import { drawStep } from '../../core/steps/draw'
import { unseen } from '../../core/unseen'
import { defineRound, type Placed } from '../../core/steps/step'
import { textStep } from '../../core/steps/text'
import { Answer, view } from '../../core/view'
import type { StepRound } from '../../core/StepRound'
import { phrases, type Phrase } from './prompts'

export const titleLimit=40
/** Titles on the list, with decoys if there are not enough fakes. */
const fullList=5

const sketch=drawStep({seconds:75,timeout:scribble})
const fake=textStep({seconds:40,limit:titleLimit,placeholder:'Your fake title',button:'Send fake'})
const pick=choiceStep({seconds:25})

/** A blank page at the deadline becomes a wobbly spiral. */
function scribble() {
  const ink=Math.floor(Math.random()*5), line=[ink]
  for(let i=0;i<60;i++) line.push(Math.round(120+i*1.6*Math.cos(i*.55)),Math.round(80+i*1.1*Math.sin(i*.55)))
  return JSON.stringify([line])
}

/** Two titles that only differ in case, punctuation or a leading "a" are the same title. */
const same=(text:string)=>text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/^(an?|the) /,'')
/** Capitals and full stops must not give the real title away. */
const plain=(text:string)=>{
  const low=text.toLowerCase().replace(/[.!?…]+$/,'').trim()
  return low.charAt(0).toUpperCase()+low.slice(1)
}

interface Title { text:string; authors:number[]; real:boolean }
/** One drawing's turn. */
interface Turn { artist:number; fakes:Placed<any,string>; picks:Placed<any,string>; titles(round:StepRound):Title[] }

/** The real title, everybody's fakes and enough decoys, in a random order. */
export function list({real,decoys}:Phrase,fakes:ReadonlyMap<number,string>):Title[] {
  const titles:Title[]=[{text:plain(real),authors:[],real:true}]
  const find=(text:string)=>titles.find(t=>same(t.text)===same(text))
  for(const [seat,text] of fakes){
    const twin=find(text)
    if(twin) twin.authors.push(seat)
    else titles.push({text:plain(text),authors:[seat],real:false})
  }
  for(const text of decoys) if(titles.length<fullList && !find(text)) titles.push({text:plain(text),authors:[],real:false})
  return shuffle(titles)
}

const deal=unseen('sketchy-business',phrases,phrase=>phrase.real)

export const round=defineRound({
  steps:{sketch,fake,pick},
  // Everybody draws every round, so a small group plays more rounds.
  rounds:players=>players<5?3:players<7?2:1,
  fewest:3,
  deal({players,turn}) {
    // A reshuffle in the middle of dealing could repeat a phrase.
    const hand=new Set<Phrase>()
    while(hand.size<players.length) hand.add(deal())
    const secrets=[...hand], phrase=new Map(players.map((seat,i)=>[seat,secrets[i]]))
    const drawn=sketch.ask(seat=>({question:'Draw: '+phrase.get(seat)!.real}),
      {title:'Draw your secret phrase!',coach:'No words, no letters, no peeking!'})

    const turns=shuffle(players).map((artist):Turn=>{
      const secret=phrase.get(artist)!, others=players.filter(seat=>seat!==artist)
      let titles:Title[]|undefined
      const all=(r:StepRound)=>titles ??= list(secret,r.answers(fakes))
      const easel=(r:StepRound)=><figure class="easel">
        <Answer class="page" round={r} to={drawn} seat={artist}/>
        <figcaption>Drawn by {r.name(artist)}</figcaption>
      </figure>
      const fakes:Turn['fakes']=fake.ask({question:'Make up a title for the drawing on the TV'},{
        // Somebody who left without a drawing has no turn.
        who:r=>r.answers(drawn).has(artist)?others:[],
        title:'What could this be?',coach:'Write a fake title on your phone. Make it sound real!',announce:'fake',
        check:text=>!same(text)?'Use some letters in your title.':
          same(text)===same(secret.real)?'That’s the real title! Make up a different one.':undefined,
        show:view(easel)
      })
      const picks:Turn['picks']=pick.ask((seat,r)=>{
        const mine=all(r).findIndex(t=>t.authors.includes(seat))
        return {question:'Which title is real?',options:all(r).map(t=>t.text),...mine>=0 && {mine}}
      },{
        who:r=>r.answers(drawn).has(artist)?others:[],
        title:'Which title is real?',coach:'Only one of these is true. Pick it on your phone!',announce:'votes-open',
        show:view(r=><>
          {easel(r)}
          <ol class="titles">
            {all(r).map((t,i)=><li><b>{letter(i)}</b> {t.text}</li>)}
          </ol>
        </>),
        reveal:view(r=>{
          const votes=[...r.answers(picks)], names=(seats:number[],glue:string)=>seats.map(n=>r.name(n)).join(glue)
          return <>
            {easel(r)}
            <ol class="titles">
              {all(r).map((t,i)=>{
                const fooled=votes.filter(([,text])=>text===t.text).map(([seat])=>seat)
                return <li class={t.real?'real':''}>
                  <b>{letter(i)}</b> {t.text}
                  <small>
                    {t.real?'The real title!':t.authors.length?'Faked by '+names(t.authors,' and '):'Nobody wrote this one'}
                    {fooled.length>0 && ' • Picked by '+names(fooled,', ')}
                  </small>
                </li>
              })}
            </ol>
          </>
        })
      })
      return {artist,fakes,picks,titles:all}
    })

    return {
      title:'Draw your secret phrase!',
      brief:turn===1?['✏️ Your phone has a secret phrase. Draw it!','🤥 Then make up fake titles for each other’s drawings.','🕵️ Find the real title. Fool everybody else!']:
        ['✏️ New secret phrases for everybody.','🤥 Which fakes worked last time? Use that!'],
      recap:['✏️ Your phone has a secret phrase. Draw it, without any words!'],
      play:[drawn,...turns.flatMap(t=>[t.fakes,t.picks])],
      gallery:drawn,
      score(seat,r) {
        let points=0
        for(const {artist,picks,titles} of turns) for(const [voter,text] of r.answers(picks)){
          const choice=titles(r).find(t=>t.text===text)!
          if(choice.real) points+=voter===seat?2:artist===seat?1:0
          else if(choice.authors.includes(seat)) points++
        }
        return points
      },
      result(r) {
        const points=[...r.points()], high=Math.max(...points.map(([,n])=>n))
        const best=points.filter(([,n])=>n===high).map(([seat])=>r.name(seat))
        return !high?'Nobody fooled anybody. Remarkable!':best.length>1?'It’s a tie at the top!':best[0]+' wins this round!'
      }
    }
  }
})
