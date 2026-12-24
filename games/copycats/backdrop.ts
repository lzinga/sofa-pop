import Phaser from 'phaser'
import { coral, gold, ink, paper, preferences, W, H, type PartyScene } from '../../core/PartyScene'

type Art = Phaser.GameObjects.Graphics

function paw(g: Art, color: number) {
  g.fillStyle(color).fillEllipse(0, 6, 22, 15)
  g.fillCircle(-6, 8, 6).fillCircle(6, 8, 6)
  for (const sign of [-1, 1]) {
    g.fillEllipse(sign * 5, -10, 8, 11)
    g.fillEllipse(sign * 13, -4, 7, 10)
  }
}

// The fish and cord share a pivot at the ceiling.
function pendant(g: Art, length: number, color: number) {
  g.lineStyle(4, ink).lineBetween(0, -5, 0, length)
  g.fillStyle(gold, .09).fillCircle(0, length, 48)
  g.fillStyle(gold, .13).fillCircle(0, length, 34)
  g.fillStyle(ink).fillRoundedRect(-8, length - 23, 16, 16, 5)
  g.fillStyle(color).fillTriangle(-17, length, -40, length - 14, -40, length + 14)
  g.strokeTriangle(-17, length, -40, length - 14, -40, length + 14)
  g.fillStyle(color).fillEllipse(0, length, 54, 34)
  g.strokeEllipse(0, length, 54, 34)
  g.fillStyle(ink).fillCircle(14, length - 2, 3.8)
  g.lineStyle(3, paper).lineBetween(-11, length - 7, -16, length + 4)
  g.lineBetween(-2, length - 7, -7, length + 4)
}

function dish(g: Art) {
  g.fillStyle(ink, .35).fillEllipse(0, 26, 135, 16)
  g.fillStyle(ink).fillRoundedRect(-58, -8, 116, 35, 12)
  g.fillStyle(coral).fillRoundedRect(-53, -6, 106, 28, 9)
  g.fillStyle(ink).fillRoundedRect(-64, -17, 128, 16, 8)
  for (const [x, y] of [[-20,-23],[17,-23],[-39,-17],[0,-19],[36,-17]]) {
    g.fillStyle(ink).fillCircle(x, y, 13)
    g.fillStyle(0xffb475).fillCircle(x, y, 9)
    g.fillStyle(0xbe5f45).fillCircle(x + 2, y - 2, 2)
  }
  g.fillStyle(paper).fillRoundedRect(-59, -13, 118, 8, 4)
  g.fillTriangle(-9, 10, -18, 4, -18, 16).fillEllipse(1, 10, 23, 13)
  g.fillStyle(ink).fillCircle(6, 9, 1.8)
}

/** The café trim shares the lobby stage so panels and transitions cover it naturally. */
export function decorate(scene: PartyScene): void {
  const layer = scene.group(0, 0, scene.stage)
  function art(x: number, y: number) {
    const graphic = scene.add.graphics({ x, y })
    layer.add(graphic)
    return graphic
  }
  const lights: Art[] = []
  for (const right of [false, true]) {
    const edge = (x: number) => right ? W - x : x
    const sign = right ? -1 : 1
    const lamp = art(edge(403), 0).setScale(sign, 1)
    pendant(lamp, 83, gold)
    lights.push(lamp)
    for (const x of [329, 477]) {
      const bulb = art(edge(x), 0)
      const y = x === 329 ? 45 : 35
      bulb.lineStyle(3, ink).lineBetween(0, -4, 0, y)
      bulb.fillStyle(gold, .12).fillCircle(0, y, 23)
      bulb.fillStyle(gold).fillCircle(0, y, 9).lineStyle(3, ink).strokeCircle(0, y, 9)
      bulb.fillStyle(paper).fillCircle(-3, y - 3, 3)
    }
    for (let i = 0; i < 8; i++) {
      const step = i % 2 ? 1 : -1
      const print = art(edge(32 + step * 9), 195 + i * 77)
      paw(print.setAlpha(.19).setAngle(sign * (step * 21 + 9)), paper)
    }
    dish(art(edge(124), H - 55).setScale(sign, 1))
    for (let i = 0; i < 3; i++) {
      paw(art(edge(218 + i * 52), H - 55 + (i % 2 ? 10 : -7)).setAngle(sign * 73).setAlpha(.32), gold)
    }
  }

  let elapsed = 0
  function swing(_time: number, delta: number) {
    if (preferences.motion) elapsed += delta
    for (const [i, light] of lights.entries()) {
      light.angle = preferences.motion ? Math.sin(elapsed / 880 + i * 2) * 4 : 0
    }
  }
  scene.events.on(Phaser.Scenes.Events.UPDATE, swing)
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.UPDATE, swing)
  })
}
