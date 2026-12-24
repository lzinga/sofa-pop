import Phaser from 'phaser'
import type { Feedback } from './feedback'
import { paint } from './graphics'
import type { PartyScene } from './PartyScene'

export type ButtonStyle = {
  icon?: 'play' | 'help' | 'settings'
  tone?: Feedback
  printed?: boolean
}

const plum = 0x360d2b
const cocoa = '#360d2b'

function icon(s: PartyScene, kind: NonNullable<ButtonStyle['icon']>) {
  const key = paint(s,'icon:'+kind,120,120,ctx => {
    ctx.fillStyle = cocoa
    ctx.translate(60,60)
    if (kind === 'help') {
      ctx.font = '124px Lilita'
      ctx.textAlign = 'center'
      ctx.fillText('?',0,42)
    } else if (kind === 'play') {
      ctx.lineWidth = 15
      ctx.lineJoin = 'round'
      ctx.strokeStyle = cocoa
      ctx.beginPath()
      ctx.moveTo(-34,-43)
      ctx.lineTo(36,0)
      ctx.lineTo(-34,43)
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
    } else {
      for (let i=0;i<8;i++) {
        ctx.rotate(Math.PI/4)
        ctx.beginPath()
        ctx.roundRect(-11,-55,22,26,4)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.arc(0,0,43,0,Math.PI*2)
      ctx.arc(0,0,20,0,Math.PI*2,true)
      ctx.fill()
    }
  })
  return s.add.image(0,0,key)
}

/** The container owns its input. Moving the face never moves the pointer target. */
export class Button extends Phaser.GameObjects.Container {
  readonly label: Phaser.GameObjects.Text
  private face: Phaser.GameObjects.Container
  private highlight: Phaser.GameObjects.Graphics
  private held = false
  private focused = false
  private depthPx: number

  constructor(s: PartyScene, x: number, y: number, w: number, h: number, text: string,
    fill: number, size: number, style: ButtonStyle) {
    super(s,x,y)
    this.setName(text).setSize(w,h)
    this.setInteractive({
      useHandCursor:true,
      hitArea: new Phaser.Geom.Rectangle(0,0,w,h),
      hitAreaCallback: (_area: unknown,px:number,py:number) => {
        const dx = Math.max(Math.abs(px-w/2)-(w-h)/2,0)
        return dx*dx+(py-h/2)**2 <= (h/2)**2
      }
    })
    const r=h/2, line=style.printed ? 8 : 6
    this.depthPx = style.printed ? 10 : 6
    this.highlight = s.add.graphics().setVisible(false)
    this.highlight.lineStyle(5,0xfffbab).strokeRoundedRect(-w/2-7,-r-7,w+14,h+14,r+7)
    const shadow = s.add.graphics().fillStyle(plum).fillRoundedRect(-w/2,-r+this.depthPx,w,h,r)
    this.face = s.add.container()
    this.add([this.highlight,shadow,this.face])
    const surface = s.add.graphics()
    surface.fillStyle(fill).fillRoundedRect(-w/2,-r,w,h,r)
    if (style.printed) {
      const grainKey = paint(s,'paper:'+w+'x'+h,w,h,ctx => {
        ctx.beginPath()
        ctx.roundRect(0,0,w,h,h/2)
        ctx.clip()
        let seed=573
        const rnd=() => (seed=seed*16807%2147483647)/2147483647
        for(let i=0;i<w*h*.18;i++) {
          ctx.fillStyle=rnd()>.5 ? 'rgba(115,42,9,.046)' : 'rgba(255,255,252,.105)'
          ctx.fillRect(rnd()*w,rnd()*h,1.6,1.6)
        }
        ctx.lineWidth = 5
        ctx.strokeStyle = 'rgba(255,255,243,.47)'
        ctx.beginPath()
        ctx.roundRect(7,7,w-14,h-6,h/2-6)
        ctx.stroke()
      })
      this.face.add([surface,s.add.image(0,0,grainKey)])
    } else this.face.add(surface)
    this.face.add(s.add.graphics().lineStyle(line,plum).strokeRoundedRect(-w/2,-r,w,h,r))
    this.label = s.label(0,0,text,size,cocoa,this.face)
    const iconSize = style.icon ? Math.round(h*.59) : 0
    const gap = style.icon ? Math.round(h*.14) : 0
    const available = w-h*.54-iconSize-gap
    if (this.label.width>available) this.label.setScale(available/this.label.width)
    if (style.icon) {
      const symbol = icon(s,style.icon).setDisplaySize(iconSize,iconSize)
      symbol.x = -(this.label.displayWidth+gap)/2
      this.label.x = (iconSize+gap)/2
      this.face.add(symbol)
    }
  }

  focus(on: boolean, motion: boolean) {
    this.focused = on
    this.highlight.setVisible(on)
    if (!on) this.held = false
    this.updateFace(motion)
  }

  hold(on: boolean, motion: boolean) {
    this.held = on
    this.updateFace(motion)
  }

  private updateFace(motion: boolean) {
    this.scene.tweens.killTweensOf(this.face)
    this.face.setAlpha(this.held ? .87 : 1)
    if (!motion) {
      this.face.setScale(1).setY(0)
      return
    }
    const y = this.held ? this.depthPx : this.focused ? -3 : 0
    const scale = this.held ? .985 : this.focused ? 1.015 : 1
    if (this.held) this.face.setY(y).setScale(scale)
    else this.scene.tweens.add({targets:this.face,y,scale,duration:145,ease:'Back.Out'})
  }
}
