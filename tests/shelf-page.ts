import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { PNG } from 'pngjs'
import { shelf } from '../src/catalog'
import { makeHost } from '../tools/serve'
import { launch } from './launch'

/** The shelf without Phaser: every way to move and press, a second page, and the page beside today's shelf. */
const server = makeHost(false)
async function run() {
  server.listen(0)
  await once(server,'listening')
  const base = 'http://localhost:'+(server.address() as AddressInfo).port+'/'
  const browser = await launch()
  const snap = async (page:import('playwright').Page,name:string) => {
    if (process.env.SOFA_PREVIEW) await page.screenshot({path:path.join(process.env.SOFA_PREVIEW,name+'.png')})
  }
  try {
    const tv = await browser.newPage({viewport:{width:1280,height:720},hasTouch:true}), errors:string[] = []
    tv.setDefaultTimeout(15000)
    tv.on('pageerror',e => errors.push(e.message))
    await tv.addInitScript('window.pads=[];navigator.getGamepads=()=>window.pads')
    const open = async (hash='') => { await tv.goto('about:blank'); await tv.goto(base+'screens-shelf-new.html'+hash); await tv.locator('body[data-ready]').waitFor() }
    const focus = (name:string) => tv.waitForFunction(n => document.querySelector('[data-focus]')?.textContent === n,name)
    const opened = async (name?:string) => {
      if (!name) return assert.equal(await tv.locator('body').getAttribute('data-opened'),null)
      await tv.locator('body[data-opened="'+name+'"]').waitFor()
      // One press opens one screen, and nothing else reacts while it changes.
      assert.equal(await tv.locator('main').evaluate(m => (m as HTMLElement).inert),true)
      await tv.waitForFunction(() => !document.querySelector('main')!.inert)
      await tv.evaluate(() => { delete document.body.dataset.opened })
    }
    const tile = (name:string) => tv.locator('.tile',{hasText:name}), [first,second] = shelf.map(g => g.title)
    const bar = tv.locator('.details .fit').first()

    // Keys begin at the highlighted game.
    await open()
    await tv.keyboard.press('Enter')
    await opened(first)
    await tv.keyboard.press('ArrowRight')
    await focus(second)
    assert.equal(await bar.innerText(),second)
    await tv.keyboard.press('ArrowLeft')
    await tv.keyboard.press('ArrowUp')
    await focus('Home')
    assert.equal(await bar.innerText(),first,'the bar keeps describing a game')
    await tv.keyboard.press('Space')
    await opened('Home')
    await tv.keyboard.press('Escape')
    await opened('Home')
    // A modified key gives up the press.
    await tv.keyboard.down('Enter')
    await tv.keyboard.down('Control')
    await tv.keyboard.up('Enter')
    await tv.keyboard.up('Control')
    await tv.waitForTimeout(100)
    await opened()

    // Mouse: hovering focuses, sliding off cancels.
    const box = (await tile(second).boundingBox())!, x = box.x+box.width/2, y = box.y+box.height/2
    await tv.mouse.move(x,y)
    await focus(second)
    await tv.mouse.down()
    assert.equal(await tv.locator('[data-held]').count(),1)
    await tv.mouse.move(x,y+box.height)
    assert.equal(await tv.locator('[data-held]').count(),0)
    await tv.mouse.up()
    await tv.mouse.move(x,y)
    await tv.mouse.down()
    await tv.mouse.move(x+60,y)
    await tv.mouse.up()
    await tv.waitForTimeout(100)
    await opened()
    await tv.mouse.click(x,y)
    await opened(second)
    await tv.mouse.move(2,2)
    await tv.touchscreen.tap(x,y)
    await opened(second)

    // Gamepad
    await tv.evaluate(() => {
      (window as any).pads = [{index:0,connected:true,axes:[0,0],buttons:Array.from({length:16},() => ({pressed:false}))}]
      window.dispatchEvent(new Event('gamepadconnected'))
    })
    const pad = (change:string) => tv.evaluate('new Promise(r=>{const p=pads[0];'+change+';requestAnimationFrame(()=>requestAnimationFrame(r))})')
    await tv.mouse.move(2,2)
    await tv.mouse.move(x,y)
    await tv.mouse.move(2,2)
    await pad('p.axes=[-1,0]')
    await focus(first)
    await pad('p.axes=[0,0]')
    await pad('p.buttons[15].pressed=true')
    await pad('p.buttons[15].pressed=false')
    await focus(second)
    await pad('p.buttons[0].pressed=true')
    await pad('p.buttons[0].pressed=false')
    await opened(second)

    // A second page starts at its first game, and long names stay inside their tiles.
    await open('#12')
    assert.equal(await tv.locator('.tile').count(),8)
    await tv.waitForTimeout(700)
    await snap(tv,'shelf-full')
    await tv.getByRole('button',{name:'Next'}).click()
    await tv.getByText('2 / 2').waitFor()
    assert.equal(await tv.locator('.tile').count(),4)
    assert.equal(await tv.locator('.tile.shown').textContent(),shelf[8%shelf.length].title)
    await tv.waitForTimeout(500)
    await snap(tv,'shelf-second')

    // Beside today's shelf, one key moves both.
    await tv.goto(base+'screens-shelf.html')
    await tv.locator('body[data-ready]').waitFor()
    const beside = tv.frameLocator('#new')
    await beside.locator('body[data-ready]').waitFor()
    await tv.keyboard.press('ArrowRight')
    await beside.locator('.tile[data-focus]',{hasText:second}).waitFor()
    // Today's side is one canvas, so look for the color of the second game in its description bar.
    const today = (await tv.locator('#today').boundingBox())!, clip = {x:today.x+today.width*.45,y:today.y+today.height*.876,width:1,height:1}
    const wanted = shelf[1].accent.slice(1).toLowerCase()
    for (let tries = 0, color = ''; color !== wanted; tries++) {
      assert.ok(tries < 40,'today’s shelf shows '+color+' instead of '+wanted)
      await tv.waitForTimeout(250)
      color = PNG.sync.read(await tv.screenshot({clip})).data.subarray(0,3).toString('hex')
    }
    await tv.waitForTimeout(300)
    await snap(tv,'shelf-compare')
    await tv.getByRole('button',{name:'New',exact:true}).click()
    await snap(tv,'shelf-compare-new')
    assert.deepEqual(errors,[])
    console.log('The shelf without Phaser passed with keys, mouse, touch, gamepad and two pages.')
  } finally { await browser.close() }
}
run().then(() => process.exit(0),e => {console.error(e);process.exit(1)})
