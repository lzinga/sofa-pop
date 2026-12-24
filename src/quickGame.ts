import type { LobbyGame } from '../core/game'
import { LobbyScene } from '../core/LobbyScene'
import { PartyScene, light } from '../core/PartyScene'
import { backdrop, sparkle } from '../core/graphics'
import { connection } from './connection'
import { entrance, roundAudio, settings, soundtrack } from './sound'

export function quickScenes(game:LobbyGame, colors:[string,string], help:string){
  const leave=(scene:PartyScene)=>{soundtrack();scene.go('shelf')}
  class Title extends PartyScene {
    constructor(){super(game.id)}
    create(){
      this.describe(game.title+'. Play, How to play, Back to shelf')
      backdrop(this,...colors)
      this.title(800,100,game.title,90,game.accent)
      this.plate(800,270,300,172)
      this.stage.add(this.add.image(800,270,game.id).setDisplaySize(277,155))
      sparkle(this,550,270,36)
      sparkle(this,1050,270,36)
      this.button(800,419,468,'Play',()=>this.go(game.id+'-lobby','zoom'),parseInt(game.accent.slice(1),16),92,55,{icon:'play'})
      this.button(800,566,468,'How to play',()=>this.message('How to play',help),undefined,92,48)
      this.button(800,710,468,'Back to shelf',()=>leave(this),undefined,92,48)
      this.label(800,835,game.minPlayers+'–10 players   •   One phone each',32,light)
      this.back(()=>leave(this))
    }
  }
  return [new Title(),new LobbyScene({manifest:game,connection,poses:{cheer:{y:-65,angle:14}},
    background:colors,cheer:'cheer',picker:'Pick a '+game.role,roundAudio,
    music:()=>soundtrack(), sound:i=>entrance(game,game.cast[i]),settings,leave})]
}
