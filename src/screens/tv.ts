import './seed'
import { Room, type LobbyView } from '../../core/net'
import { roundScreen } from '../../core/RoundScreen'
import { sample } from '../../core/sample'
import type { Session } from '../../core/Session'
import type { StepRound } from '../../core/StepRound'
import { games } from '../catalog'
import { useBackdrops } from '../../core/backdrop'
import { useExtras } from '../../core/extras'
import { backdrops } from '../backdrops'
import { extras } from '../extras'

/** One screen of a match. */
export interface Moment { part:string; name:string }
/** What the page around this frame may use. */
export interface StageFrame extends Window {
  moments:Moment[]
  look(seat:number):LobbyView
  /** Returns what to tell the player if the TV refuses. */
  send(seat:number,action:string,value:unknown):string | undefined
}

useExtras(extras)
useBackdrops(backdrops)
const names=['Grandma','Uncle Bob','Maximilian','Sam','Great-Aunt Wilhelmina W.','Alexandra','Dad','Mum','Zoë','Christopher']
const query=new URLSearchParams(location.search)
const game=games.find(g=>g.id===query.get('game'))!, size=Number(query.get('players'))
/** Stops at this moment. Without it, the match plays to the end to list them all. */
const at=query.has('at')?Number(query.get('at')):Infinity

const room=new Room(game,game.cast.map(c=>c.name),game.lobby.host({react(){},refresh(){}}))
for(let i=0;i<size;i++) room.act('phone'+i,{type:'join',i,name:names[i]})
const session={room,publish(){
  screen.update()
  parent.postMessage('screen-changed',location.origin)
}} as unknown as Session
const screen=roundScreen(session,game,{audio:()=>0,mute:{on:()=>true,toggle(){}}})
const press=(id:string)=>document.querySelector<HTMLButtonElement>('#partyRound #'+id)!.click()

/** Plays a match with made-up answers and stops before every press of the main button. */
function* match():Generator<Moment> {
  screen.start()
  yield {part:'Match',name:'Rules'}
  press('next')
  press('pause')
  const length=game.play!.rounds?.(size) ?? game.rounds ?? 1
  for(let n=1;n<=length;n++){
    const round=room.round as StepRound, part='Round '+n
    yield {part,name:'Brief'}
    press('next')
    while(round.phase!=='result'){
      const name=(round.index+1)+'. '+round.stepName
      if(round.revealing) yield {part,name:name+' (reveal)'}
      else {
        if(round.held){
          yield {part,name:name+' (look up)'}
          press('next')
        }
        yield {part,name}
        for(const {number} of [...round.crowd]){
          const step=round.view(number).step!
          const issue=round.act(number,'step:'+round.id+':'+step.index,sample(round.current.step,step.prompt,number,['Answer from '+round.name(number),'Answer '+number,'A'+number]))
          if(issue) throw Error(name+' refused a made-up answer: '+issue)
        }
        screen.update()
      }
      press('next')
    }
    if(round.held){
      yield {part,name:round.rules.hidden?'Unmasking':'Suspense'}
      press('next')
    }
    yield {part,name:'Result'}
    press('next')
  }
  yield {part:'Match',name:'Final scores'}
  if(!game.play!.credits) return
  press('next')
  for(let n=1;;n++){
    yield {part:'Match',name:'Credits '+n}
    if(document.querySelector('#partyRound #next')!.textContent==='New game') return
    press('next')
  }
}

const moments:Moment[]=[]
for(const moment of match()){
  moments.push(moment)
  if(moments.length>at) break
}
Object.assign(window,{
  moments,
  look:(seat:number)=>JSON.parse(JSON.stringify(room.view('phone'+(seat-1)))),
  send(seat:number,action:string,value:unknown){
    const issue=room.action('phone'+(seat-1),action,JSON.parse(JSON.stringify(value)))
    if(!issue) session.publish()
    return issue
  }
} satisfies Partial<StageFrame>)
