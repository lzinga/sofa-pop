import { buildSync } from 'esbuild'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { shelf } from '../src/catalog'
import { makeHost } from '../tools/serve'
import { launch } from './launch'

/** The shelf: every way to move and press, a second page, and every number of games on it. */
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
    /** A shelf with this many games. There are not enough real ones for a second page. */
    const open = async (count=shelf.length) => {
      const body = buildSync({stdin:{resolveDir:process.cwd(),contents:`import { shelf } from './src/catalog'
        const real=[...shelf]
        shelf.length=0
        for(let i=0;i<${count};i++) shelf.push(real[i%real.length])
        import('./src/main')`},bundle:true,write:false,minify:true,alias:{tone:'tone/build/esm/index.js'}}).outputFiles[0].text
      await tv.unroute('**/bundles/tv.js*')
      await tv.route('**/bundles/tv.js*',route => route.fulfill({contentType:'text/javascript',body}))
      await tv.goto(base)
      await tv.getByRole('button',{name:'Host a party'}).click()
      await scene('shelf')
    }
    const scene = (name:string) => tv.waitForFunction(n => { const m = document.querySelector<HTMLElement>('#menu')!; return m.dataset.scene === n && !m.inert },name)
    const focus = (name:string) => tv.waitForFunction(n => document.querySelector('[data-focus]')?.textContent === n,name)
    /** One press opened this page. Goes back to the shelf. */
    const opened = async (id?:string) => {
      if (!id) return assert.equal(await tv.locator('#menu').getAttribute('data-scene'),'shelf')
      await scene(id)
      await tv.mouse.move(2,2)
      if (id === 'home') await tv.getByRole('button',{name:'Host a party'}).click()
      else await tv.keyboard.press('Escape')
      await scene('shelf')
      await tv.waitForTimeout(500)
    }
    const tile = (name:string) => tv.locator('.tile',{hasText:name}), [first,second] = shelf.map(g => g.title), [firstId,secondId] = shelf.map(g => g.id)
    const bar = tv.locator('.details .fit').first()

    // Keys begin at the highlighted game.
    await open()
    await tv.keyboard.press('Enter')
    await opened(firstId)
    await tv.keyboard.press('ArrowRight')
    await focus(second)
    assert.equal(await bar.innerText(),second)
    await tv.keyboard.press('ArrowLeft')
    await tv.keyboard.press('ArrowUp')
    await focus('Home')
    assert.equal(await bar.innerText(),first,'the bar keeps describing a game')
    await tv.keyboard.press('Space')
    await opened('home')
    await tv.keyboard.press('Escape')
    await opened('home')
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
    await opened(secondId)
    await tv.mouse.move(2,2)
    await tv.touchscreen.tap(x,y)
    await opened(secondId)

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
    await opened(secondId)

    // A second page starts at its first game, and any number of games fits without overlap.
    for (const count of [2,4,5,7,12]) {
      await open(count)
      await tv.waitForTimeout(700)
      const boxes = await tv.locator('.tile').evaluateAll(tiles => tiles.map(t => t.getBoundingClientRect().toJSON() as DOMRect))
      assert.equal(boxes.length,Math.min(8,count))
      for (const [i,a] of boxes.entries()) {
        assert.ok(a.left >= 25 && a.right <= 1255 && a.top >= 115 && a.bottom <= 578,count+' games fit')
        for (const b of boxes.slice(i+1)) assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top,count+' games do not overlap')
      }
      await snap(tv,'shelf-'+count)
    }
    await tv.getByRole('button',{name:'Next'}).click()
    await tv.getByText('2 / 2').waitFor()
    assert.equal(await tv.locator('.tile').count(),4)
    assert.equal(await tv.locator('.tile.shown').textContent(),shelf[8%shelf.length].title)
    await tv.waitForTimeout(500)
    await snap(tv,'shelf-second')
    assert.deepEqual(errors,[])
    console.log('The shelf passed with keys, mouse, touch, gamepad and two pages.')
  } finally { await browser.close() }
}
run().then(() => process.exit(0),e => {console.error(e);process.exit(1)})
