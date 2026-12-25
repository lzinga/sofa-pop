import {title,table} from './audio/music'
import { LobbyScene } from '../../core/LobbyScene'
import { PartyScene, W, H, preferences } from '../../core/PartyScene'
import { showGuide } from '../../core/Guide'
import { connection } from '../../src/connection'
import { announcer, countdown, duck, entrance, mute, roundEffect, score, scoredRound, settings, soundtrack } from '../../src/sound'
import { game } from './game'
import assets from './assets.json'
import { buttons, effects } from './audio/cues'

function leave(scene:PartyScene){
  soundtrack()
  scene.go('shelf')
}

class Title extends PartyScene {
  protected buttonSounds=buttons
  constructor(){ super(game.id) }
  create(){
    soundtrack(title)
    this.describe(game.title+'. Play, How to play, Back to shelf')
    this.stage.add(this.add.image(0,0,'wild-cards:title').setOrigin(0).setDisplaySize(W,H))
    // Align pointer and remote focus with the painted buttons in the 1672 × 941 illustration.
    const controls=this.group(0,0).setScale(W/1672,H/941)
    this.hit(326,595,510,133,()=>this.go(game.id+'-lobby','zoom'),32,controls,'launch')
    this.hit(329,736,435,105,()=>showGuide(this,game,undefined,undefined,announcer),25,controls)
    this.hit(330,849,429,87,()=>leave(this),22,controls,'back')
    this.back(()=>leave(this))
    if(preferences.motion){
      for(const [i,[x,y]] of [[794,88],[948,264],[1381,142],[157,533],[498,533],[1284,808]].entries()){
        const glint=this.add.star(x,y,4,6,27,0xfffdd1).setAlpha(0)
        controls.add(glint)
        this.tweens.add({targets:glint,alpha:1,angle:65,duration:380,delay:i*280,yoyo:true,repeat:-1,repeatDelay:2200})
      }
    }
  }
}

const lobby=new LobbyScene({
  manifest:game,connection,background:['#801b67','#230f38'],poses:{cheer:{y:-46,angle:18,scaleX:.12}},
  cheer:'cheer',picker:'Pick a card',roundAudio:scoredRound,duck,mute,voice:announcer,countdown,
  buttonSounds:buttons,effect:event=>roundEffect(event,effects),
  music:()=>soundtrack(table),score:state=>score(table,state),
  sound:i=>entrance(game,game.cast[i]),settings,leave
})

export const tv={game,assets,scenes:[new Title(),lobby]}
