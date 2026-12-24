import Phaser from 'phaser'
import { PartyScene, W, H } from './PartyScene'

/** Build static art once and hand its texture to Phaser for every frame. */
export function paint(s: PartyScene, key: string, w: number, h: number,
  draw: (ctx: CanvasRenderingContext2D) => void) {
  if (!s.textures.exists(key)) {
    const canvas = s.textures.createCanvas(key,w,h)!
    draw(canvas.context)
    canvas.refresh()
    s.events.once(Phaser.Scenes.Events.SHUTDOWN,() => { if (s.textures.exists(key)) s.textures.remove(key) })
  }
  return key
}

export function backdrop(s: PartyScene, center: string, edge: string) {
  const key = paint(s, 'rays:'+center+edge, W, H, ctx => {
    const gradient = ctx.createRadialGradient(800,460,40,800,460,1030)
    gradient.addColorStop(0,center)
    gradient.addColorStop(1,edge)
    ctx.fillStyle = gradient
    ctx.fillRect(0,0,W,H)
    ctx.save()
    ctx.translate(800,460)
    ctx.fillStyle = 'rgba(255,251,184,.055)'
    for (let i=0;i<21;i++) {
      ctx.beginPath()
      ctx.moveTo(0,0)
      ctx.lineTo(1100,-95)
      ctx.lineTo(1100,65)
      ctx.fill()
      ctx.rotate(2*Math.PI/21)
    }
    ctx.restore()
    ctx.fillStyle = 'rgba(29,11,50,.11)'
    for (let y=3;y<H;y+=6) for (let x=y%12;x<W;x+=7) ctx.fillRect(x,y,2,2)
  })
  s.stage.add(s.add.image(W/2,H/2,key))
}

export function crop(s: PartyScene, image: string, key: string, w: number, h: number,
  rect: (img: HTMLImageElement) => [number,number,number,number], radius = 22) {
  return paint(s,key,w,h,ctx => {
    const img = s.textures.get(image).getSourceImage() as HTMLImageElement
    ctx.beginPath()
    ctx.roundRect(0,0,w,h,radius)
    ctx.clip()
    ctx.drawImage(img,...rect(img),0,0,w,h)
  })
}

export function sparkle(s: PartyScene, x: number, y: number, size: number, color = 0xffcf26) {
  const star = s.add.star(x,y,4,size*.37,size,color).setStrokeStyle(5,0x31162f).setAngle(15)
  s.stage.add(star)
  return star
}
