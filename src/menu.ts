import {desktop,practice} from './connection'
import { enablePlaytest, playtest } from './playtest'
import { animateRoom } from './livingRoom'
import { shelf } from './catalog'
import layout from './art/room/buttons.json'
import { illustratedMenu } from '../core/IllustratedMenu'
import { PartyScene, dark, ink, paper, light, preferences } from '../core/PartyScene'
import { backdrop, crop, sparkle } from '../core/graphics'
import { settings, soundtrack } from './sound'

export class Home extends PartyScene {
  constructor() { super('home') }
  create() {
    this.describe('Sofa Pop!  Host a party, How to play, Settings')
    animateRoom(this)
    illustratedMenu(this,layout,{
      host: { text:'Host a party', size:62, fill:0xffcf10, inset:14, icon:'play', tone:'launch',
        run:() => { soundtrack(); this.go('shelf','wipe') } },
      help: { text:'How to play', size:57, icon:'help', inset:30,
        run:() => this.message('How to play','Pick a game on the TV. Everyone scans the QR code with their phone, chooses a character and joins. You can also add a player on the TV.') },
      settings: { text:'Settings', size:58, icon:'settings', inset:34, run:() => settings(this) }
    })
  }
}

export class Shelf extends PartyScene {
  private page = 0
  constructor() { super('shelf') }
  create() {
    const pages = Math.ceil(shelf.length/3)
    const cards = shelf.slice(this.page*3,this.page*3+3)
    const pageLabel = pages > 1 ? 'Page '+(this.page+1)+' of '+pages : ''
    this.describe('Pick a game. ' + cards.map(m => m.title + (m.status === 'coming-soon' || (m.status==='playtest' && !playtest) ? ' coming soon' : '')).join(', ') + (pageLabel ? '. '+pageLabel : ''))
    backdrop(this,'#16b3a0','#005564')
    this.title(800,94,'Pick a game!',92)
    sparkle(this,462,118,33)
    sparkle(this,1138,78,33)
    cards.forEach((game,i) => {
      const { accent } = game
      const available = (game.status === 'lobby' || (game.status==='playtest' && playtest)) && !!this.scene.get(game.id)
      const color = Number('0x'+accent.slice(1))
      const x = 800+(i-(cards.length-1)/2)*493
      const angle = [-2,1.5,-1][i] ?? 0
      const card = this.group(x,480).setAngle(angle)
      this.plate(0,9,444,540,0xff6058,32,card,10)
      this.plate(0,-9,444,540,color,32,card,4)
      this.plate(0,-43,444,472,paper,32,card,0)
      const picture = crop(this, game.id, 'card:'+game.id,436,292, img => [0,0,img.width,img.height],26)
      card.add(this.add.image(0,-129,picture))
      card.add(this.add.rectangle(0,18,429,5,ink))
      const title = this.label(0,65,game.title,48,dark,card)
      title.setScale(Math.min(1,406/title.width))
      const hook = this.label(0,134,game.hook,26,dark,card,true).setWordWrapWidth(397,true)
      hook.setScale(Math.min(1,89/hook.height))
      const stats = game.minPlayers+'–'+game.maxPlayers+' players   •   '+game.minutes.join('–')+' min'
      this.label(0,224,available ? playtest ? game.minPlayers+'–'+game.maxPlayers+' phones   •   Playtest' : stats : 'COMING SOON',28,dark,card)
      if (available) this.hit(0,0,448,566,() => {
        this.go(game.id,'zoom')
      },32,card,'launch')
      if (preferences.motion) this.tweens.add({targets:card,y:{from:560,to:480},alpha:{from:0,to:1},
        duration:330,delay:i*70,ease:'Back.Out'})
    })
    const home = () => this.go('home')
    this.button(146,88,157,'Home',home,paper,61,30,{tone:'back'})
    this.button(1448,88,188,'Settings',() => settings(this))
    this.back(home)
    if (pages > 1) {
      const turn = (by:number) => {
        this.page = (this.page + by + pages) % pages
        this.scene.restart()
      }
      this.button(534,843,200,'Previous',() => turn(-1),paper,61,30,{tone:'back'})
      this.label(800,843,pageLabel,29,light,this.stage,true)
      this.button(1066,843,200,'Next',() => turn(1))
    } else if(practice) this.label(800,843,'Choose a game. Your four controllers will connect automatically.',29,light,this.stage,true)
    else if(desktop && playtest) this.button(800,834,510,'Practice on this computer',()=>location.assign('practice.html'),0xffce12,61,32)
    else if(playtest) this.label(800,843,'Family playtest   •   Choose a game, then scan its QR code.',29,light,this.stage,true)
    else {
      if(desktop) this.button(1294,834,410,'Practice on this computer',()=>location.assign('practice.html'),paper,61,27)
      this.button(800,834,510,'Playtest all three games',()=>{
      enablePlaytest()
      this.scene.restart()
    },0xffce12,61,32)
    }
  }
}
