import { graphemes, playerName } from './net'
import { PartyScene, dark, gold, light, ink } from './PartyScene'

/** A TV can have only a directional pad. Keep all editing actions reachable with it. */
export function editName(scene: PartyScene, initial: string, done: (name: string | null) => void) {
  scene.open('Player name',1120,786)
  const panel = scene.panel
  scene.plate(800,211,944,80,ink,20,panel,0)
  const value = scene.label(800,211,'',45,light)
  const hint = scene.label(800,286,'',25,dark,panel,true)
  let draft = initial
  let upper = !initial
  const letters: (() => void)[] = []
  function draw(error = '') {
    value.setText(draft || 'Use character name').setScale(1).setAlpha(draft ? 1 : .7)
    if (value.width > 890) value.setScale(890/value.width)
    hint.setText(error || graphemes(draft).length+' / 24   •   Leave blank for the character name')
    scene.game.canvas.setAttribute('aria-description','Player name, '+value.text+', '+hint.text)
    letters.forEach(update => update())
  }
  function change(next: string) {
    if (graphemes(next).length > 24) return draw('24 characters maximum')
    if (playerName(next) === null) return draw('Choose a name without network addresses')
    draft = next
    upper = !draft || draft.endsWith(' ')
    draw()
  }
  function finish(save: boolean) {
    scene.dismiss()
    done(save ? playerName(draft) : null)
  }
  const erase = () => change(graphemes(draft).slice(0,-1).join(''))
  scene.back(() => finish(false))
  ;['qwertyuiop',"asdfghjkl'",'zxcvbnm-!.','1234567890'].forEach((row,r) => {
    Array.from(row).forEach((key,c) => {
      const text = () => upper ? key.toUpperCase() : key
      const button = scene.button(368+96*c,355+75*r,79,key,() => change(draft+text()),undefined,56,32)
      if (key.toUpperCase() !== key) letters.push(() => button.label.setText(text()))
    })
  })
  scene.button(440,659,222,'Aa',() => { upper = !upper; draw() })
  scene.button(680,659,222,'Space',() => change(draft+' '))
  scene.button(920,659,222,'Delete',erase)
  scene.button(1160,659,222,'Clear',() => change(''))
  scene.button(635,759,292,'Cancel',() => finish(false))
  scene.button(965,759,292,'Done',() => finish(true),gold)
  const type = (e: KeyboardEvent) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
    if (e.key !== 'Backspace' && Array.from(e.key).length !== 1) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.type === 'keydown') {
      if (e.key === 'Backspace') erase()
      else change(draft+e.key)
    }
  }
  window.addEventListener('keydown',type,true)
  window.addEventListener('keyup',type,true)
  panel.once('destroy',() => {
    window.removeEventListener('keydown',type,true)
    window.removeEventListener('keyup',type,true)
  })
  draw()
}
