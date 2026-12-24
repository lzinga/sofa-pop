import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { chromium } from 'playwright'
import { makeHost } from '../tools/serve'

const server = makeHost(false)
async function run() {
  server.listen(0)
  await once(server,'listening')
  const base = 'http://localhost:'+(server.address() as AddressInfo).port+'/'
  const browser = await chromium.launch({
    executablePath:process.env.SOFA_CHROMIUM || undefined, args:['--enable-unsafe-swiftshader']
  })
  try {
    const tv = await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
    const errors:string[] = []
    tv.setDefaultTimeout(15000)
    tv.on('pageerror',e => { errors.push(e.message); console.error(e.message) })
    // Capture synthesized pitches where they are scheduled, independently of the sound output device.
    await tv.addInitScript(() => {
      const original = AudioParam.prototype.setValueAtTime
      AudioParam.prototype.setValueAtTime = function(value,time) {
        if (value>200 && value<3000)
          document.documentElement.dataset.notes = (document.documentElement.dataset.notes ?? '')+Math.round(value)+','
        return original.call(this,value,time)
      }
    })
    const snap = async (name:string) => {
      if (process.env.SOFA_PREVIEW) await tv.screenshot({path:path.join(process.env.SOFA_PREVIEW,name+'.png')})
    }
    const pref = (value: string) => tv.waitForFunction(v => localStorage.getItem('phaser-prefs')?.includes(v),value)
    const scene = (name: string) => tv.waitForFunction(n => document.querySelector('canvas')?.dataset.scene === n,name)
    const panel = (name: string | null) => tv.waitForFunction(n =>
      document.querySelector('canvas')?.getAttribute('aria-description') === n,name)
    const notes = () => tv.evaluate(() => document.documentElement.dataset.notes ?? '')
    const reset = () => tv.evaluate(() => { document.documentElement.dataset.notes='' })
    const tap = async (x:number,y:number) => {
      await tv.touchscreen.tap(x*.8,y*.8)
      await tv.waitForTimeout(160)
    }
    await tv.goto(base)
    await tv.waitForFunction(() => document.querySelector('canvas')?.getAttribute('aria-label')?.includes('Host a party'))
    // An OS gesture can cancel a stationary touch. It must never count as Play.
    const cdp = await tv.context().newCDPSession(tv)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:270,y:450}]})
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
    await cdp.detach()
    await tv.waitForTimeout(400)
    assert.equal(await tv.locator('canvas').getAttribute('data-scene'),'home')
    await tv.mouse.move(270,450)
    await tv.waitForTimeout(240)
    await snap('focus')
    const crop = { x:690, y:48, width:365, height:377 }
    const start = await tv.screenshot({clip:crop})
    await tv.mouse.down()
    await tv.waitForTimeout(280)
    await snap('pressed')
    await tv.mouse.move(780,420)
    await tv.mouse.up()
    await tv.waitForTimeout(385)
    assert.notDeepEqual(start,await tv.screenshot({clip:crop}))
    assert.equal(await tv.locator('canvas').getAttribute('data-scene'),'home')
    await snap('bounce')
    await reset()
    await tv.keyboard.press('Tab')
    await tv.keyboard.press('ArrowDown')
    await tv.keyboard.press('Enter')
    await panel('How to play')
    await tv.waitForTimeout(180)
    await snap('keyboard-help')
    assert.ok((await notes()).includes('1047,'),'Expected a high C on the home menu')
    await tv.keyboard.press('Escape')
    await panel(null)
    // The dismissed dialog returns focus to Help. A modified key-up cancels
    // its press and leaves the next control available for a TV remote.
    await tv.keyboard.down('Enter')
    await tv.keyboard.down('Control')
    await tv.keyboard.up('Enter')
    await tv.keyboard.up('Control')
    await tv.keyboard.press('Tab')
    const remote = (key:string) => tv.evaluate(k => {
      for (const type of ['keydown','keyup'])
        window.dispatchEvent(new KeyboardEvent(type,{key:k,bubbles:true,cancelable:true}))
    },key)
    await remote('OK')
    await panel('Settings')
    await remote('GoBack')
    await panel(null)
    await tv.keyboard.press('Shift+Tab')
    await tv.keyboard.press('Space')
    await panel('How to play')
    await tv.keyboard.press('Escape')
    await panel(null)
    await tap(335,790)
    await tap(965,450)
    await pref('"motion":false')
    await tap(635,450)
    await pref('"muted":true')
    await reset()
    await tap(800,668)
    const still = await tv.screenshot({clip:crop})
    await tv.waitForTimeout(600)
    assert.deepEqual(still,await tv.screenshot({clip:crop}))
    await tap(335,790)
    assert.equal(await notes(),'')
    await tap(635,450)
    await pref('"muted":false')
    await tap(965,450)
    await pref('"motion":true')
    await tap(800,668)
    await tap(335,572)
    await scene('shelf')
    await tv.waitForTimeout(800)
    await tap(310,490)
    await tv.waitForFunction(() => document.querySelector('canvas')?.getAttribute('aria-label')?.includes('Copycats. Play'))
    await tv.waitForTimeout(520)
    await snap('game-buttons')
    await reset()
    await tap(790,572)
    await snap('copycats-help')
    assert.ok((await notes()).includes('698,'),'Expected Copycats F5 chime')
    await tv.keyboard.press('Escape')
    await tap(790,716)
    await scene('shelf')
    assert.deepEqual(errors,[])
    console.log('Press cancellation, animated and reduced motion, keyboard, touch, mute and game-specific chimes passed.')
  } finally { await browser.close() }
}
run().then(() => process.exit(0),e => {console.error(e);process.exit(1)})
