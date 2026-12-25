import type { LobbyGame } from '../core/game'
import { LobbyScene } from '../core/LobbyScene'
import { PartyScene, light } from '../core/PartyScene'
import { backdrop, sparkle } from '../core/graphics'
import type { Track } from '../core/audio'
import type { ButtonSounds, RoundSounds } from '../core/feedback'
import { showGuide } from '../core/Guide'
import { connection } from './connection'
import { countdown, announcer, duck, entrance, mute, roundEffect, score, scoredRound, settings, soundtrack } from './sound'

export interface QuickSound { title?:Track; lobby?:Track; buttons?:ButtonSounds; effects?:RoundSounds }

export function quickScenes(game:LobbyGame, colors:[string,string], sound:QuickSound={}):PartyScene[]{
  const {title,lobby=title,buttons,effects}=sound
  const leave=(scene:PartyScene)=>{soundtrack();scene.go('shelf')}
  class Title extends PartyScene {
    protected buttonSounds=buttons ?? {}
    constructor(){super(game.id)}
    create(){
      soundtrack(title)
      this.describe(game.title+'. Play, How to play, Back to shelf')
      backdrop(this,...colors)
      this.title(800,100,game.title,90,game.accent)
      this.plate(800,270,300,172)
      this.stage.add(this.add.image(800,270,game.id).setDisplaySize(277,155))
      sparkle(this,550,270,36)
      sparkle(this,1050,270,36)
      this.button(800,419,468,'Play',()=>this.go(game.id+'-lobby','zoom'),parseInt(game.accent.slice(1),16),92,55,{icon:'play'})
      this.button(800,566,468,'How to play',()=>showGuide(this,game,undefined,undefined,announcer),undefined,92,48)
      this.button(800,710,468,'Back to shelf',()=>leave(this),undefined,92,48)
      this.label(800,835,game.minPlayers+'–'+game.maxPlayers+' players   •   One phone each',32,light)
      this.back(()=>leave(this))
    }
  }
  return [new Title(),new LobbyScene({manifest:game,connection,poses:{cheer:{y:-65,angle:14}},
    background:colors,cheer:'cheer',picker:'Pick a '+game.role,roundAudio:scoredRound,duck,mute,voice:announcer,countdown,
    buttonSounds:buttons,effect:event=>roundEffect(event,effects),
    music:()=>soundtrack(lobby),score:lobby && (state=>score(lobby,state)),
    sound:i=>{
      if(lobby)score(lobby,{phase:'lobby',progress:0},true)
      entrance(game,game.cast[i])
    },settings,leave})]
}
