import Phaser from 'phaser'
import { navigation, type Action } from './navigation'
import type { Transition } from './PackLoader'
import { Button, type ButtonStyle } from './Button'
import { feedbackEvent, type Feedback, type ButtonSounds } from './feedback'

export const ink = 0x31162f, paper = 0xffefd0, gold = 0xffc72e, coral = 0xff6058
export const dark = '#31162f', light = '#fff0d3'
export const W = 1600, H = 900
type Group = Phaser.GameObjects.Container
type Press = () => void
type Control = {
  x:number; y:number
  zone: Phaser.GameObjects.Zone | Button
  focus: (active:boolean) => void
  hold: (down:boolean) => void
  press: Press
}
type Layer = { group: Group; controls: Control[]; back?: Press; index: number; start?: number }

export const preferences = { motion: !matchMedia('(prefers-reduced-motion: reduce)').matches }

/** A stage has one focus scope. Opening a panel suspends input to the scene underneath. */
export abstract class PartyScene extends Phaser.Scene {
  protected buttonSounds: ButtonSounds = {}
  private armed?: { control:Control; source:string }
  private leaving = false
  private preferred?: Button
  private returnFocus = -1
  private base!: Layer
  private modal?: Layer
  private get active() { return this.modal ?? this.base }
  get stage() { return this.base.group }
  get panel() { return this.active.group }
  get modalOpen() { return !!this.modal }

  init() {
    this.modal = undefined
    this.base = { group: this.add.container(), controls: [], index: -1 }
    this.armed = undefined
    this.leaving = false
    this.input.enabled = true
    this.preferred = undefined
    this.returnFocus = -1
    this.game.canvas.removeAttribute('aria-description')
    navigation(this,(...args) => this.navigate(...args),() => this.cancel())
    this.describe(this.scene.key)
  }

  describe(title: string) {
    const canvas = this.game.canvas
    canvas.setAttribute('role', 'application')
    canvas.setAttribute('aria-label', title)
    canvas.dataset.scene = this.scene.key
  }

  back(action: Press) { this.active.back = action }

  /** Keys continue from this control while nothing has focus. Controls count in the order they were added. */
  startAt(index:number) { this.base.start = index }
  prefer(button:Button) { this.preferred = button }

  go(target:string,effect:Transition='fade') {
    if (this.leaving) return
    this.leaving = true
    this.cancel()
    this.input.enabled = false
    const start = () => this.scene.start('loading',{target})
    if (!preferences.motion) { start(); return }
    if (effect === 'wipe') {
      const curtain = this.add.rectangle(0,0,W,H,0x21142d).setOrigin(1,0).setDepth(1000)
      this.tweens.add({targets:curtain,x:W,duration:165,ease:'Cubic.InOut',onComplete:start})
      return
    }
    const camera = this.cameras.main
    if (effect === 'zoom') camera.zoomTo(1.06,150,Phaser.Math.Easing.Cubic.In)
    camera.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE,start)
    camera.fadeOut(150,33,20,45)
  }

  private cue(event: Feedback) {
    this.game.events.emit(feedbackEvent,event,this.buttonSounds)
  }

  private cancel() {
    this.armed?.control.hold(false)
    this.armed = undefined
  }

  private select(layer: Layer, index: number, chime = true) {
    if (index === layer.index) return
    this.cancel()
    layer.controls[layer.index]?.focus(false)
    layer.index = index
    layer.controls[index]?.focus(true)
    if (index >= 0 && chime) this.cue('focus')
  }

  private arm(control:Control, source:string) {
    if (this.armed) return
    this.armed = {control,source}
    control.hold(true)
    this.cue('down')
  }

  private release(control:Control, source:string) {
    if (this.armed?.control !== control || this.armed.source !== source) return
    this.cancel()
    if (control.zone.input?.enabled && this.active.controls.includes(control)) control.press()
  }

  private navigate(key:Action, down:boolean, source:string, repeat=false, reverse=false) {
    if (this.leaving || !this.input.enabled) return
    if (!down) {
      if (this.armed?.source === source) this.release(this.armed.control,source)
      return
    }
    const layer = this.active, { controls } = layer
    const index = layer.index < 0 ? layer.start ?? -1 : layer.index
    const list = controls.filter(c => c.zone.input?.enabled)
    if (key === 'Escape') {
      if (!repeat && layer.back) { this.cancel(); this.cue('back'); layer.back() }
      return
    }
    if (!list.length) return
    const current = controls[index]
    if (key === 'Enter' || key === ' ') {
      if (!repeat) {
        const target = list.includes(current) ? current : list.find(c => c.zone === this.preferred) ?? list[0]
        this.select(layer,controls.indexOf(target),false)
        this.arm(target,source)
      }
      return
    }
    const direction = (key === 'Tab' && reverse) || ['ArrowLeft','ArrowUp'].includes(key) ? -1 : 1
    let next = list[direction < 0 ? list.length - 1 : 0]
    if (current && list.includes(current)) {
      const fallback = list[(list.indexOf(current) + direction + list.length) % list.length]
      if (key === 'Tab') next = fallback
      else {
        const vertical = key === 'ArrowDown' || key === 'ArrowUp'
        const cost = (c: Control) => {
          const along = direction * (vertical ? c.y - current.y : c.x - current.x)
          const across = Math.abs(vertical ? c.x - current.x : c.y - current.y)
          return along > 8 ? along + across * 2 : Infinity
        }
        const best = list.slice().sort((a,b) => cost(a) - cost(b))[0]
        next = isFinite(cost(best)) ? best : fallback
      }
    }
    this.select(layer, controls.indexOf(next))
  }

  group(x: number, y: number, parent = this.panel) {
    const container = this.add.container(x, y)
    parent.add(container)
    return container
  }

  plate(x: number, y: number, w: number, h: number, color = paper, r = 24, parent = this.panel, shadow = 10) {
    const g = this.add.graphics()
    if (shadow) g.fillStyle(ink).fillRoundedRect(x-w/2, y-h/2+shadow, w, h, r)
    g.fillStyle(color).fillRoundedRect(x-w/2, y-h/2, w, h, r)
    g.lineStyle(6, ink).strokeRoundedRect(x-w/2, y-h/2, w, h, r)
    parent.add(g)
    return g
  }

  label(x: number, y: number, text: string, size: number, color = dark, parent = this.panel, body = false) {
    const item = this.add.text(x, y, text, {
      fontFamily: body ? 'Nunito' : 'Lilita', fontSize: size, color, align: 'center',
      padding: { top: 4, bottom: 5, left: 5, right: 5 }
    }).setOrigin(0.5)
    parent.add(item)
    return item
  }

  title(x: number, y: number, text: string, size: number, color = light) {
    const group = this.group(x, y)
    this.label(0, 13, text, size, '#ff6258', group).setStroke(dark, 12)
    this.label(0, 0, text, size, color, group).setStroke(dark, 9)
    return group.setAngle(-2)
  }

  private bind(zone: Control['zone'], action: Press, focus: Control['focus'],
    hold: Control['hold'], tone: Feedback) {
    const layer = this.active
    const pos = zone.getWorldTransformMatrix()
    const i = layer.controls.length
    const control: Control = {
      zone, x:pos.tx, y:pos.ty, focus, hold,
      press: () => { this.cue(tone); action() },
    }
    layer.controls.push(control)
    const events = Phaser.Input.Events
    zone.on(events.GAMEOBJECT_POINTER_OVER, (p: Phaser.Input.Pointer) => {
      if (this.active === layer && !p.isDown) this.select(layer,i)
    })
    zone.on(events.GAMEOBJECT_POINTER_OUT, () => {
      if (this.active === layer && layer.index === i) this.select(layer,-1)
    })
    zone.on(events.GAMEOBJECT_POINTER_DOWN, (p: Phaser.Input.Pointer) => {
      if (this.active !== layer || p.button > 0 || this.armed) return
      this.select(layer,i,false)
      this.arm(control,'pointer'+p.id)
    })
    zone.on(events.GAMEOBJECT_POINTER_UP, (p: Phaser.Input.Pointer) => {
      if (this.active !== layer || this.armed?.source !== 'pointer'+p.id) return
      // Phaser routes TOUCH_CANCEL through its pointer-up handler too.
      if (p.wasCanceled || p.button > 0 || p.getDistance() > 35) this.cancel()
      else this.release(control,'pointer'+p.id)
    })
    return (enabled: boolean) => {
      if (zone.input) zone.input.enabled = enabled
      if (!enabled && layer.index === i) this.select(layer,-1)
    }
  }

  hit(x: number, y: number, w: number, h: number, press: Press, r = h/2, parent = this.panel,
    tone: Feedback = 'select', focused?: (on: boolean) => void) {
    const ring = this.add.graphics().setVisible(false)
    ring.lineStyle(9, ink, 0.65).strokeRoundedRect(x-w/2-6,y-h/2-6,w+12,h+12,r+6)
    ring.lineStyle(6, 0xfffcab).strokeRoundedRect(x-w/2-6,y-h/2-6,w+12,h+12,r+6)
    const zone = this.add.zone(x,y,w,h).setInteractive({useHandCursor:true})
    parent.add([ring, zone])
    return this.bind(zone,press,on => { ring.setVisible(on); focused?.(on) },down => ring.setAlpha(down ? .5 : 1),tone)
  }

  button(x: number, y: number, w: number, text: string, press: Press, fill = paper, h = 61,
    size = 30, style: ButtonStyle = {}) {
    const group = new Button(this,x,y,w,h,text,fill,size,style)
    this.panel.add(group)
    const enable = this.bind(group,press,on => group.focus(on,preferences.motion),
      on => group.hold(on,preferences.motion),style.tone ?? 'select')
    return { label:group.label, group, enabled: (on: boolean) => { enable(on); group.setAlpha(on ? 1 : .5) } }
  }

  openLayer(title:string) {
    this.dismiss()
    this.returnFocus = this.base.index
    this.select(this.base,-1)
    this.game.canvas.setAttribute('aria-description',title)
    const group = this.add.container().setDepth(100)
    this.modal = { group, controls: [], index: -1, back: () => this.dismiss() }
    return group
  }

  open(title: string, width = 810, height = 455) {
    const group=this.openLayer(title)
    group.add(this.add.rectangle(W/2,H/2,W,H,ink,.76).setInteractive())
    this.plate(W/2,H/2,width,height)
    this.label(W/2,(H-height)/2+67,title,59)
  }

  dismiss() {
    if (!this.modal) return
    this.cancel()
    this.modal.group.destroy()
    this.modal = undefined
    this.game.canvas.removeAttribute('aria-description')
    if (this.base.controls[this.returnFocus]?.zone.input?.enabled)
      this.select(this.base,this.returnFocus,false)
    this.returnFocus = -1
  }

  message(title: string, body: string) {
    this.open(title,890,500)
    this.label(800,450,body,33,dark,this.panel,true).setWordWrapWidth(766,true)
    this.button(800,626,240,'Got it!',() => this.dismiss(),gold)
  }
}
