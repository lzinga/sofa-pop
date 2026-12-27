import { launch } from './launch'
import { menuOf } from './menu'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { type Page } from 'playwright'
import { PNG } from 'pngjs'
import sharp from 'sharp'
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
  const browser=await launch('--host-resolver-rules=MAP *.local 127.0.0.1')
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
    const {root,screen,press}=menuOf(tv)
    await screen('Host a party')
    await press('Host a party')
    await screen('Pick a game')
    await press('Copycats')
    await screen('Copycats. Play')
    await press('Play')
    const code=(await screen('Copycats, ready')).split(', ')[2]
    const phone=await open(origin+'phone.html#'+code)
    await phone.locator('#cast button').first().click()
    const seat=await screen('1 / 10 joined')
    await phone.locator('#face .portrait').waitFor()
    if(process.env.SOFA_PREVIEW){
      await grid.screenshot({path:path.join(process.env.SOFA_PREVIEW,'roster.png'),fullPage:true})
      await press('Start round').catch(()=>{})
      await tv.waitForTimeout(200)
      await tv.keyboard.press('Escape')
      await tv.waitForTimeout(250)
    }
    const crop=()=>tv.screenshot({clip:{x:486,y:245,width:70,height:60}})
    // The seat bounces in first.
    await tv.waitForTimeout(900)
    const before=await crop()
    const url=(p:Page)=>p.locator('.portrait:visible').first().evaluate(el=>el.getAttribute('style')!.match(/cast.webp[^"]+/)?.[0])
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
      assert.equal(await root.getAttribute('aria-label'),seat)
      const target=PNG.sync.read(png)
      const {width,height}=target
      const frame=await sharp(fs.readFileSync(path.join(dist,'games/copycats/art/cast.webp'))).extract({left:0,top:0,width,height}).ensureAlpha().raw().toBuffer()
      // The sheet is WebP, so it is close to the portrait and not the same to the last bit.
      let off=0
      for(let i=0;i<frame.length;i+=4) for(let c=0;c<3;c++) off+=Math.abs(frame[i+c]-target.data[i+c])*target.data[i+3]/255
      assert.ok(off/(width*height*3)<4,'The sheet has another portrait, off by '+off/(width*height*3))
    }
    await swap(other)
    assert.ok(!before.equals(await crop()),'The live TV portrait did not change')
    await swap(original)
    assert.ok(before.equals(await crop()),'The restored portrait did not match')
    assert.equal(await url(grid),initial)
    assert.deepEqual(errors,[])
    console.log('Live grid, studio, phone and TV seat updated and restored without closing the room.')
  } finally { await browser.close(); server.close() }
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
