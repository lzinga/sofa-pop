import manifest from './game.json'
import { round } from './round'
import type { LobbyGame } from '../../core/game'

export const game:LobbyGame = {...manifest,round,lobby:{
  host:tv=>({ action(seat,action){
    if(action!=='cheer') return 'Choose a reaction.'
    tv.react(seat,'cheer')
  }}),
  buttons:()=>[{label:'Cheer!',action:'cheer',value:true,cooldownMs:1200}]
}}
