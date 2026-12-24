import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { chromium, type Page } from 'playwright'
import { PNG } from 'pngjs'
import { game } from '../games/copycats/game'
import { spriteDirectory } from '../tools/atlas'
import { preview } from '../tools/build'
import { localServer } from '../tools/lan'
import { liveSprites } from '../tools/liveSprites'

async function run(){
  // A disposable copy tests a real file save without touching the artist's PNGs.
  const dist=preview(true)
  const fixture=path.dirname(dist)
  const source=spriteDirectory(fixture,game)
  fs.cpSync(spriteDirectory(process.cwd(),game),source,{recursive:true})
  const server=localServer(dist,false,(app,http)=>liveSprites(app,http,fixture,dist,[game]))
  server.listen(0)
  await once(server,'listening')
  const base='http://localhost:'+(server.address() as AddressInfo).port+'/'
  const {origin}=await (await fetch(base+'discovery')).json()
  const browser=await chromium.launch({executablePath:process.env.SOFA_CHROMIUM || undefined,
    args:['--host-resolver-rules=MAP *.local 127.0.0.1','--enable-unsafe-swiftshader']})
  const errors:string[]=[]
  async function open(url:string) {
    const page=await browser.newPage({viewport:{width:1280,height:800}})
    page.on('pageerror',e=>errors.push(e.message))
    await page.goto(url)
    return page
  }
  try {
    const grid=await open(base+'grid.html?game=copycats')
    assert.deepEqual(await grid.locator('figcaption').allTextContents(),game.cast.map(c=>c.name))
    const studio=await open(base+'studio.html')
    assert.equal(await studio.getAttribute('#grid','href'),'grid.html?game=copycats')
    const tv=await open(base)
    await tv.setViewportSize({width:1280,height:720})
    const screen=async(text:string)=>{
      const c=tv.locator('canvas[aria-label*="'+text+'"]')
      await c.waitFor()
      await tv.waitForTimeout(700)
      return (await c.getAttribute('aria-label'))!
    }
    await screen('Host a party')
    await tv.mouse.click(268,458)
    await screen('Pick a game')
    await tv.mouse.click(248,392)
    await screen('Copycats. Play')
    await tv.mouse.click(632,326)
    const code=(await screen('Copycats, ready')).split(', ')[2]
    const phone=await open(origin+'phone.html#'+code)
    await phone.locator('#cast button').first().click()
    const seat=await screen('1 / 10 joined')
    await phone.locator('#face .portrait').waitFor()
    if(process.env.SOFA_PREVIEW){
      await grid.screenshot({path:path.join(process.env.SOFA_PREVIEW,'roster.png'),fullPage:true})
      await tv.mouse.click(707,561)
      await tv.waitForTimeout(200)
      await tv.keyboard.press('Escape')
      await tv.waitForTimeout(250)
    }
    const crop=()=>tv.screenshot({clip:{x:486,y:245,width:70,height:60}})
    const before=await crop()
    const url=(p:Page)=>p.locator('.portrait:visible').first().evaluate(el=>el.getAttribute('style')!.match(/cast.png[^"]+/)?.[0])
    const initial=await url(grid)
    assert.ok(initial?.includes('?v='))
    const file=path.join(source,'plum.png')
    const original=fs.readFileSync(file)
    const other=fs.readFileSync(path.join(source,'pippin.png'))
    fs.writeFileSync(file,'unfinished')
    await grid.waitForTimeout(900)
    assert.equal(await url(grid),initial)
    async function swap(png:Buffer) {
      const prev=await url(grid)
      fs.writeFileSync(file,png)
      const pages=[grid,studio,phone]
      await Promise.all(pages.map(p=>p.waitForFunction(old=>
        Array.from(document.querySelectorAll<HTMLElement>('.portrait')).some(el=>el.offsetWidth && !el.style.backgroundImage.includes(old!)),prev)))
      for(const page of pages)assert.equal(await url(page),await url(grid))
      await tv.waitForTimeout(600)
      assert.equal(await tv.locator('canvas').getAttribute('aria-label'),seat)
      const atlas=PNG.sync.read(fs.readFileSync(path.join(dist,'games/copycats/art/cast.png')))
      const target=PNG.sync.read(png)
      const frame=new PNG({width:target.width,height:target.height})
      PNG.bitblt(atlas,frame,0,0,target.width,target.height,0,0)
      assert.ok(frame.data.equals(target.data))
    }
    await swap(other)
    assert.ok(!before.equals(await crop()),'The live Phaser portrait did not change')
    await swap(original)
    assert.ok(before.equals(await crop()),'The restored portrait did not match')
    assert.equal(await url(grid),initial)
    assert.deepEqual(errors,[])
    console.log('Live grid, studio, phone and Phaser seat updated and restored without closing the room.')
  } finally { await browser.close(); server.close() }
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
