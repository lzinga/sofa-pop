import { games } from '../catalog'
import { fit } from '../fit'
import type { PhoneFrame } from './phone'
import type { Moment, StageFrame } from './tv'

const get=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T
const pickGame=get<HTMLSelectElement>('game'), pickSize=get<HTMLSelectElement>('players')
const pickMoment=get<HTMLSelectElement>('moment'), pickSeat=get<HTMLSelectElement>('seat')
const tv=get<HTMLIFrameElement>('tv'), phone=get<HTMLIFrameElement>('phone'), problem=get('problem')
const made=games.filter(g=>g.play)

// The address remembers what is open, so a reload comes back to it.
const place=new URLSearchParams(location.hash.slice(1))
const number=(name:string,low:number,high:number,otherwise:number)=>{
  const value=Number(place.get(name) ?? NaN)
  return Number.isInteger(value) && value>=low && value<=high?value:otherwise
}
const fill=(list:HTMLSelectElement,options:[value:string,text:string][],value:string)=>{
  list.replaceChildren(...options.map(([v,text])=>new Option(text,v)))
  list.value=value
}
/** Loads a frame and waits until its script has run. */
const load=(frame:HTMLIFrameElement,url:string)=>new Promise<void>(done=>{
  frame.addEventListener('load',()=>done(),{once:true})
  frame.contentWindow!.location.replace(url)
})
const wrong=(message='')=>{ problem.textContent=message; problem.hidden=!message }

let moments:Moment[]=[], turn=0
const phoneReady=load(phone,'./screens-phone.html')
async function refresh() {
  await phoneReady
  const stage=tv.contentWindow as StageFrame, seat=Number(pickSeat.value)
  if(!stage.look || !(phone.contentWindow as PhoneFrame).show) return
  ;(phone.contentWindow as PhoneFrame).show(stage.look(seat),(action,value)=>stage.send(seat,action,value))
}
async function open(at=0,list=true) {
  const mine=++turn, game=made.find(g=>g.id===pickGame.value)!, seed=place.get('seed') ?? '1'
  const url='./screens-tv.html?'+new URLSearchParams({game:game.id,players:pickSize.value,seed})
  delete document.body.dataset.ready
  if(list){
    await load(tv,url)
    if(mine!==turn) return
    moments=(tv.contentWindow as StageFrame).moments ?? []
    if(!moments.length) return wrong('This game stopped with an error. The browser console has the details.')
    pickMoment.replaceChildren()
    let group:HTMLOptGroupElement | undefined
    moments.forEach((m,i)=>{
      if(group?.label!==m.part) pickMoment.append(group=Object.assign(document.createElement('optgroup'),{label:m.part}))
      group.append(new Option(m.part==='Match'?m.name:m.part+' · '+m.name,String(i)))
    })
  }
  at=Math.max(0,Math.min(at,moments.length-1))
  pickMoment.value=String(at)
  await load(tv,url+'&at='+at)
  if(mine!==turn) return
  for(const [key,value] of Object.entries({game:game.id,players:pickSize.value,at:String(at),seat:pickSeat.value,seed})) place.set(key,value)
  history.replaceState(null,'','#'+place)
  get<HTMLButtonElement>('back').disabled=at===0
  get<HTMLButtonElement>('next').disabled=at===moments.length-1
  await refresh()
  document.body.dataset.ready=''
}
function seats(value:number) {
  const size=Number(pickSize.value)
  fill(pickSeat,Array.from({length:size},(_,i)=>[String(i+1),'Phone '+(i+1)]),String(Math.min(value,size)))
}
function sizes(value?:number) {
  const {minPlayers:low,maxPlayers:high}=made.find(g=>g.id===pickGame.value)!
  const size=value ?? number('players',low,high,Math.min(high,Math.max(low,4)))
  fill(pickSize,Array.from({length:high-low+1},(_,i)=>[String(low+i),low+i+' players']),String(Math.min(high,Math.max(low,size))))
}

const at=()=>Number(pickMoment.value)
pickGame.onchange=()=>{ sizes(Number(pickSize.value)); seats(Number(pickSeat.value)); open() }
pickSize.onchange=()=>{ seats(Number(pickSeat.value)); open() }
pickMoment.onchange=()=>open(at(),false)
pickSeat.onchange=()=>{ place.set('seat',pickSeat.value); history.replaceState(null,'','#'+place); refresh() }
get('back').onclick=()=>open(at()-1,false)
get('next').onclick=()=>open(at()+1,false)
get('deal').onclick=()=>{ place.set('seed',String(1+Math.floor(Math.random()*1e6))); open(at()) }
addEventListener('message',e=>{ if(e.origin===location.origin && e.source===tv.contentWindow && e.data==='screen-changed' && 'ready' in document.body.dataset) refresh() })

/** Saved styles go straight in. Saved code needs a fresh page. */
new EventSource('./screens-updates').onmessage=({data})=>{
  const news=JSON.parse(data) as {styles?:true; code?:true; error?:string}
  wrong(news.error)
  if(news.code) location.reload()
  if(news.styles) for(const frame of [tv,phone])
    for(const link of frame.contentDocument!.querySelectorAll<HTMLLinkElement>('link[rel=stylesheet]')){
      // Keep the old sheet until the new one is here, so nothing flashes.
      const next=link.cloneNode() as HTMLLinkElement
      next.href=link.href.split('?')[0]+'?v='+Date.now()
      next.onload=()=>link.remove()
      link.after(next)
    }
}

fit(tv,true)
fit(phone)
fill(pickGame,made.map(g=>[g.id,g.title]),made.some(g=>g.id===place.get('game'))?place.get('game')!:made[0].id)
sizes()
seats(number('seat',1,10,1))
open(number('at',0,999,0))
