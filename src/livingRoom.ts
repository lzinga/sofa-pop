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
  stage.add(scene.add.image(0,0,'sofa:room').setOrigin(0))
  const logo = prop('brand',0,0)
  stage.add(scene.add.ellipse(1090,863,782,54,0x31162f,.24))
  const sofa = prop('sofa',1090,887).setOrigin(.5,1)
  const cushion = prop('cushion',793,690).setOrigin(.5,1)
  const snacks = prop('snacks',1382,688).setOrigin(.5,1)
  const shadow = scene.add.ellipse(1090,710,460,45,0x481635)
  stage.add(shadow)
  const impact = prop('flash-lines',1090,699).setOrigin(.5,1).setAngle(26)
  const player = scene.group(1090,307,stage)
  const signal = scene.add.image(174,-222,'home','flash-lines').setScale(.76)
  const shine = scene.add.star(204,-193,4,6,27,0xfffeeb)
  player.add([scene.add.image(0,0,'home','mascot'),signal,shine])
  const popcorn = scene.add.particles(0,0,'home',{
    frame:'popcorn',emitting:false,speedX:{min:-90,max:90},speedY:{min:-575,max:-480},
    gravityY:1150,lifespan:920,rotate:{start:0,end:230},scale:{start:.85,end:.15},
  })
  stage.add(popcorn)
  const stars = [[802,104,29],[1440,356,24],[762,288,19],[933,60,15]].map(
    ([x,y,r]) => sparkle(scene,x,y,r,r===15 ? 0xfffcce : 0xffce19))
  stage.add(stars)
  let elapsed = 0, lastPhase = 0
  const update = (_time:number,delta:number) => {
    const animate = preferences.motion
    popcorn.setVisible(animate).setActive(animate && !scene.modalOpen)
    if (animate && !scene.modalOpen) elapsed += Math.min(delta,65)
    const t = animate ? elapsed/1000 : 0
    const phase = (t/2.35+.5)%1
    if (phase < lastPhase && animate && !scene.modalOpen) popcorn.explode(3,1404,541)
    lastPhase = phase
    const height = 4*phase*(1-phase)
    const landing = Math.max(0,1-height*4)
    const rebound = Math.max(0,1-phase*6)
    const hop = 4*rebound*(1-rebound)
    player.setY(307+(1-height)*177)
      .setAngle(animate ? Math.sin(t*2.674)*3.6 : 0)
      .setScale(1+.055*landing,1-.085*landing)
    sofa.setScale(1+.009*landing,1-.039*landing)
    shadow.setY(710+7*landing).setAlpha(.12+.16*(1-height)).setScale(1-.38*height)
    impact.setVisible(animate && hop>0).setAlpha(hop).setScale(1.15+hop*.35).setY(699-hop*24)
    cushion.setY(690+7*landing-21*hop).setAngle(-7*hop)
    snacks.setY(688+7*landing-14*hop).setAngle(6*hop)
    logo.setY(-3*Math.sin(t*2.674))
    const flash = Math.max(0,1-Math.abs((t+.2)%4.7-.42)*6)
    signal.setScale(.76+flash*.13).setAlpha(animate ? .75+flash*.25 : 1)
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
