import Phaser from 'phaser'
import { PartyScene, preferences, W, H } from '../core/PartyScene'
import { sparkle } from '../core/graphics'
import layout from './art/room/buttons.json'

/** Keep scene coordinates in the illustrator's source space. Each prop has its own pivot. */
export function animateRoom(scene:PartyScene) {
  const stage = scene.group(0,0).setScale(W/layout.width,H/layout.height)
  const prop = (name:string,x:number,y:number) => {
    const sprite = scene.add.image(x,y,'home',name).setOrigin(0)
    stage.add(sprite)
    return sprite
  }
  prop('backdrop',0,0)
  const logo = prop('brand',0,0)
  const sofa = prop('sofa',650,535).setOrigin(.5,1).setPosition(1099.5,895)
  const cushion = prop('cushion',690,462).setOrigin(.5,1).setPosition(797.5,649)
  const snacks = prop('snacks',1323,478).setOrigin(.5,1).setPosition(1397.5,645)
  const player = scene.group(1122,304.5,stage)
  const phone = scene.add.image(191,-172,'home','phone')
  const signal = scene.add.image(134,-242.5,'home','flash-lines')
  const shine = scene.add.star(171,-215,4,6,27,0xfffeeb)
  player.add([scene.add.image(0,0,'sofa:mascot'),phone,signal,shine])
  const popcorn = scene.add.particles(0,0,'home',{
    frame:'popcorn',emitting:false,speedX:{min:-90,max:90},speedY:{min:-575,max:-480},
    gravityY:1150,lifespan:920,rotate:{start:0,end:230},scale:{start:.85,end:.15},
  })
  stage.add(popcorn)
  const stars = [[811,174,20],[1340,338,18],[701,418,16],[488,65,15]].map(
    ([x,y,r]) => sparkle(scene,x,y,r,r===15 ? 0xfffcce : 0xffce19))
  let elapsed = 0, lastPhase = 0
  const update = (_time:number,delta:number) => {
    const animate = preferences.motion
    popcorn.setVisible(animate).setActive(animate && !scene.modalOpen)
    if (animate && !scene.modalOpen) elapsed += Math.min(delta,65)
    const t = animate ? elapsed/1000 : 0
    const phase = (t/2.35+.5)%1
    if (phase < lastPhase && animate && !scene.modalOpen) popcorn.explode(3,1411,515)
    lastPhase = phase
    const height = 4*phase*(1-phase)
    const landing = Math.max(0,1-height*4)
    player.setY(304.5+(1-height)*96)
      .setAngle(animate ? Math.sin(t*2.674)*3.6 : 0)
      .setScale(1+.055*landing,1-.085*landing)
    sofa.setScale(1,1-.02*landing)
    cushion.setAngle(-4*landing)
    snacks.setAngle(5*landing)
    logo.setY(-3*Math.sin(t*2.674))
    const flash = Math.max(0,1-Math.abs((t+.2)%4.7-.42)*6)
    signal.setScale(1+flash*.13).setAlpha(animate ? .75+flash*.25 : 1)
    phone.setAngle(-2*flash)
    shine.setVisible(animate).setScale(.1+flash*1.25).setAngle(t*80).setAlpha(flash)
    for (const [i,item] of stars.entries()) {
      const glint = (.5+.5*Math.sin(t*3.7+i*1.7))**2
      item.setVisible(animate).setScale(.2+glint*.85).setAlpha(.15+.85*glint).setAngle(11+glint*30)
    }
  }
  update(0,0)
  scene.events.on(Phaser.Scenes.Events.UPDATE,update)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN,() => scene.events.off(Phaser.Scenes.Events.UPDATE,update))
}
