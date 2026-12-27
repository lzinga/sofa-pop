import {desktop,practice} from './connection'
import { animateRoom } from './livingRoom'
import { shelf } from './catalog'
import { perPage, shelfSpots, tile } from './shelfLayout'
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
        run:() => this.message('How to play','Pick a game on the TV. Everyone scans the QR code with their phone and chooses a character. Start the round and the TV will show you the rules.') },
      settings: { text:'Settings', size:58, icon:'settings', inset:34, run:() => settings(this) }
    })
  }
}

export class Shelf extends PartyScene {
  private page = 0
  constructor() { super('shelf') }
  create() {
    const pages = Math.ceil(shelf.length/perPage)
    const cards = shelf.slice(this.page*perPage,(this.page+1)*perPage)
    const pageLabel = pages > 1 ? 'Page '+(this.page+1)+' of '+pages : ''
    this.describe('Pick a game. ' + cards.map(m => m.title + (m.status === 'coming-soon' ? ' coming soon' : '')).join(', ') + (pageLabel ? '. '+pageLabel : ''))
    backdrop(this,'#16b3a0','#005564')
    this.title(800,84,'Pick a game!',84)
    sparkle(this,484,104,30)
    sparkle(this,1116,68,30)

    // The tiles only show the picture and name. One large bar describes the highlighted game.
    const {width,height} = tile, spots = shelfSpots(cards.length)
    let controls = 0
    const choices = cards.map((game,i) => {
      const available = game.status === 'lobby' && !!this.scene.get(game.id)
      const color = Number('0x'+game.accent.slice(1)), {x,y} = spots[i]
      const card = this.group(x,y)
      this.plate(0,0,width,height,ink,28,card,8)
      const w = width-10, h = height-60
      const picture = crop(this,game.id,'card:'+game.id,w,h,img => {
        // Fill the tile without squashing. What does not fit goes mostly from the bottom.
        const fit = Math.min(img.width/w,img.height/h)
        return [(img.width-w*fit)/2,(img.height-h*fit)*.3,w*fit,h*fit]
      },24)
      card.add(this.add.image(0,5+(h-height)/2,picture))
      const title = this.label(0,height/2-28,game.title,34,light,card)
      title.setScale(Math.min(1,(width-30)/title.width))
      const frame = this.add.graphics().lineStyle(8,0xffce12).strokeRoundedRect(-width/2,-height/2,width,height,28)
      card.add(frame)

      const details = this.group(606,788)
      this.plate(0,0,1120,122,color,28,details,9)
      const name = this.label(-530,-27,game.title,42,dark,details).setOrigin(0,.5)
      const stats = this.label(530,-27,available ? game.minPlayers+'–'+game.maxPlayers+' players   •   '+game.minutes.join('–')+' min' : 'Coming soon',32,dark,details).setOrigin(1,.5)
      name.setScale(Math.min(1,(1040-stats.width)/name.width))
      const hook = this.label(-530,28,game.hook,31,dark,details,true).setOrigin(0,.5)
      hook.setScale(Math.min(1,1060/hook.width))

      if (available) this.hit(0,0,width,height,() => this.go(game.id,'zoom'),28,card,'launch',on => { if (on) show(i) })
      if (preferences.motion) this.tweens.add({targets:card,y:{from:y+60,to:y},alpha:{from:0,to:1},
        duration:300,delay:i*45,ease:'Back.Out'})
      return {card,frame,details,control:available ? controls++ : undefined}
    })
    // The highlight stays when the pointer leaves, so the bar always describes something.
    const show = (index:number) => choices.forEach(({card,frame,details,control},i) => {
      const on = i === index
      if (on && control !== undefined) this.startAt(control)
      frame.setVisible(on)
      details.setVisible(on)
      if (on) this.panel.bringToTop(card)
      if (preferences.motion) this.tweens.add({targets:card,scale:on ? 1.05 : 1,duration:110})
      else card.setScale(on ? 1.05 : 1)
    })
    show(0)

    const home = () => this.go('home')
    this.button(146,84,157,'Home',home,paper,61,30,{tone:'back'})
    this.button(1448,84,188,'Settings',() => settings(this))
    this.back(home)

    // The last column of the bottom row.
    const side = 1382, split = pages > 1
    if (split) {
      const turn = (by:number) => {
        this.page = (this.page + by + pages) % pages
        this.scene.restart()
      }
      this.button(side-112,822,120,'Previous',() => turn(-1),paper,52,24,{tone:'back'})
      this.label(side,822,(this.page+1)+' / '+pages,27,light,this.stage)
      this.button(side+112,822,120,'Next',() => turn(1),paper,52,24)
    }
    const y = split ? 750 : 788
    if (desktop && !practice)
      this.button(side,y,width,'Practice on this computer',() => location.assign('practice.html'),0xffce12,split ? 54 : 84,26)
    else this.label(side,y,practice ? 'Your four controllers connect automatically.' : 'Pick a game, then scan its QR code with your phones.',
      split ? 22 : 27,light,this.stage,true).setWordWrapWidth(width,true)
  }
}
