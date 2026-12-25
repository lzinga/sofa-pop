import Phaser from 'phaser'
import { graphemes, type Seat } from './net'
import { PartyScene, dark, gold, ink, paper, preferences } from './PartyScene'

type Portrait = { name: string; texture: string; id: string; motion: string }
export type Cast = Portrait[]
export type Pose = { x?: number; y?: number; angle?: number; scaleX?: number; scaleY?: number }

export function playerGrid(s: PartyScene, cast: Cast, capacity: number, poses: Record<string,Pose>,
  onJoin: (i: number) => void, onSelect: (seat: Seat) => void) {
  const columns = Math.min(capacity,5)
  const tiles = Array.from({length:capacity},(_,i) => {
    const row = Math.floor(i/columns)
    const n = Math.min(columns,capacity-row*columns)
    const x = 1017 + (i%columns-(n-1)/2)*182
    const y = capacity <= columns ? 465 : 465+(row-.5)*211
    const tile = s.group(x,y)
    const empty = s.add.graphics().fillStyle(0x583553).fillRoundedRect(-82,-92,164,184,21)
    empty.lineStyle(3,0x815572).strokeRoundedRect(-82,-92,164,184,21)
    tile.add(empty)
    const occupied = s.plate(0,0,164,184,paper,21,tile,4).setVisible(false)
    const puppet = s.group(0,-17,tile)
    const face = s.add.image(0,0,cast[i].texture,cast[i].id).setDisplaySize(126,126)
    puppet.add(face)
    const name = s.label(0,64,'',26,dark,tile)
    const number = s.add.circle(-67,-77,21,gold).setStrokeStyle(4,ink)
    tile.add(number)
    s.label(-67,-77,String(i+1),23,dark,tile)
    // The first phone in the room runs the show and wears the crown.
    const crown = s.add.graphics().setVisible(false)
    const points = [[-27,17],[-31,-13],[-14,1],[0,-20],[14,1],[31,-13],[27,17]].map(([x,y]) => new Phaser.Math.Vector2(x,y))
    crown.fillStyle(0xffc72e).fillPoints(points,true).lineStyle(5,ink).strokePoints(points,true,true)
    crown.setPosition(50,-86).setAngle(12)
    tile.add(crown)
    let current: Seat | undefined
    const enable = s.hit(0,0,165,185,() => { if (current) onSelect(current) },21,tile)
    const home = {x:0,y:-17,angle:0,scaleX:1,scaleY:1}
    function reset() {
      s.tweens.killTweensOf(puppet)
      puppet.setPosition(home.x,home.y).setAngle(0).setScale(1)
    }
    function react(action: string, entering = false) {
      if (!current || !preferences.motion) return
      reset()
      const pose = poses[action] ?? {y:-55, angle:-10}
      if (entering) {
        Object.assign(puppet,pose)
        s.tweens.add({targets:puppet,...home,ease:'Back.Out',duration:540})
      } else {
        s.tweens.add({targets:puppet,...pose,ease:'Sine.InOut',duration:220,yoyo:true,repeat:1})
      }
    }
    function draw(seat?: Seat) {
      const changed = current !== seat
      if (changed) reset()
      current = seat
      enable(!!seat)
      occupied.setVisible(!!seat)
      empty.setVisible(!seat)
      const character = cast[seat?.i ?? i]
      face.setTexture(character.texture,character.id).setDisplaySize(126,126).setAlpha(!seat ? .19 : seat.online ? 1 : .5)
      name.setText(!seat ? 'Open' : seat.name)
        .setColor(seat ? dark : '#dfbfd6').setScale(1).setAlpha(seat && !seat.online ? .5 : 1)
      // Fit long names by grapheme so emoji and accented letters survive truncation.
      if (name.width > 156) {
        const parts = graphemes(name.text)
        while (parts.length && name.width > 211) {
          parts.pop()
          name.setText(parts.join('')+'…')
        }
        name.setScale(Math.min(1,156/name.width))
      }
      if (changed && seat) {
        react(character.motion,true)
        onJoin(seat.i)
      }
    }
    return {draw, react, crown}
  })
  return {
    update: (seats: Seat[], host?: number) => tiles.forEach((t,i) => {
      t.draw(seats.find(p => p.number === i+1))
      t.crown.setVisible(host === i+1)
    }),
    react: (number: number, action: string) => tiles[number-1]?.react(action)
  }
}
