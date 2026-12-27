import type { LobbyGame } from '../../core/game'
import manifest from './game.json'
import { round } from './round'

export const game:LobbyGame = {
  ...manifest,play:round,
  lobby:{
    host:tv=>({
      action(seat,action){
        if(action!=='cheer')return 'Choose a reaction.'
        tv.react(seat,'cheer')
      }
    }),
    buttons:()=>[{label:'Flip!',action:'cheer',value:true,cooldownMs:1200}]
  }
}
