import type { LobbyView } from '../../core/net'
import { games } from '../catalog'
import { clearRound, roundError, showRound } from '../phoneRound'

export interface PhoneFrame extends Window {
  show(view:LobbyView,send:(action:string,value:unknown)=>string | undefined):void
}

document.querySelector<HTMLElement>('#connect')!.hidden=true
Object.assign(window,{
  show(view,send){
    if(!view.round) return clearRound()
    showRound(games.find(g=>g.id===view.game)!,view,(action,value)=>{
      // After showRound has said that it is sending.
      setTimeout(()=>{ const issue=send(action,value); if(issue) roundError(issue) })
      return true
    })
  }
} satisfies Partial<PhoneFrame>)
