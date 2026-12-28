import { launch } from './launch'
import { shelf } from '../src/catalog'
import { menuOf } from './menu'
import {cast} from '../games/copycats/game.json'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { type Page } from 'playwright'
import { PNG } from 'pngjs'
import { readFileSync } from 'node:fs'
import layout from '../games/copycats/art/menu/layout.json'
import QR from 'qrcode-generator'
import { makeHost } from '../tools/serve'
import { tracks } from '../src/tracks'

const server = makeHost(false)
const errors: string[] = []
function track(p: Page) {
  p.setDefaultTimeout(22500)
  p.on('response', res => {
    if (res.status() >= 400 && new URL(res.url()).pathname !== '/favicon.ico')
      errors.push(res.status()+' '+new URL(res.url()).pathname)
  })
  p.on('pageerror', e => { console.error(e.message); errors.push(e.message) })
  p.on('console', m => { if (m.type() === 'error' && !m.location().url.endsWith('/noise-complaint/art/cover.webp')) errors.push(m.text().slice(0,240)) })
  return p
}

async function run() {
  server.listen(0)
  await once(server,'listening')
  const base = 'http://localhost:'+(server.address() as AddressInfo).port+'/'
  const { origin } = await (await fetch(base+'discovery')).json()
  assert.match(origin,/^http:\/\/sofapop-[a-f0-9]+\.local:\d+\/$/)
  const browser = await launch('--host-resolver-rules=MAP *.local 127.0.0.1')
  try {
    const tv = track(await browser.newPage({viewport:{width:1280,height:720}}))
    const {root,screen:wait,press} = menuOf(tv)
    async function snap(name: string, p=tv) {
      if (process.env.SOFA_PREVIEW) {
        await p.waitForTimeout(750)
        await p.screenshot({path:path.join(process.env.SOFA_PREVIEW,name+'.png')})
      }
    }
    async function enter() {
      await wait('Pick a game')
      await press('Copycats')
      await wait('Copycats. Play')
      // Sample each part of the illustration at its own coordinates. A stretched picture
      // can still leave every button working and pass a click test.
      const shot = PNG.sync.read(await tv.screenshot({
        path: process.env.SOFA_PREVIEW ? path.join(process.env.SOFA_PREVIEW,'title.png') : undefined
      }))
      for (const [id,[x,y,w,h]] of Object.entries(layout.frames)) {
        const source = PNG.sync.read(readFileSync('games/copycats/art/menu/'+id+'.png'))
        let difference = 0, count = 0
        for(let v=5;v<h-5;v+=11)for(let u=5;u<w-5;u+=11){
          const a = 4*(v*w+u)
          const b = 4*(Math.floor((y+v)*shot.height/layout.height)*shot.width+Math.floor((x+u)*shot.width/layout.width))
          for(let c=0;c<3;c++){ difference+=Math.abs(source.data[a+c]-shot.data[b+c]);count++ }
        }
        assert.ok(difference/count<32,id+' frame mismatch, average channel error '+difference/count)
      }
      await press('Play')
      return (await wait('Copycats, ready')).split(', ')[2]
    }
    // Observe actual sampled audio playback without installing hooks in the app.
    await tv.addInitScript(() => {
      const prototype = AudioBufferSourceNode.prototype
      const start = prototype.start
      prototype.start = function (...args) {
        if (this.buffer && !this.loop && this.context.state === 'running') {
          document.documentElement.dataset.samples = String(Number(document.documentElement.dataset.samples || 0)+1)
        }
        return start.apply(this,args)
      }
    })
    await tv.goto(base+'?preview')
    await wait('Host a party')
    await snap('home')
    await press('Settings')
    await snap('settings')
    await tv.keyboard.press('Escape')
    // A broken cover should be retryable without fetching the two successful files again.
    const covers = new Map<string,number>()
    let broken = true
    await tv.route('**/art/cover.webp', route => {
      const file = route.request().url()
      covers.set(file,(covers.get(file) ?? 0)+1)
      if (broken && file.includes('/noise-complaint/')) return route.abort()
      return route.continue()
    })
    await press('Host a party')
    await wait('Could not load game shelf')
    broken = false
    const beforeRetry = new Map(covers)
    await press('Retry')
    await wait('Pick a game')
    assert.equal(covers.size,shelf.length)
    for (const [file,total] of covers)
      assert.equal(total,beforeRetry.get(file)! + Number(file.includes('/noise-complaint/')))
    await tv.unroute('**/art/cover.webp')
    console.log('Failed cover recovered without reloading the other covers.')
    await wait('Pick a game')
    await snap('shelf')
    const code = await enter()
    assert.match(code,/^[A-Z2-9]{6}$/)
    await snap('lobby')
    await press('+ Join here')
    await snap('all-cats')
    await tv.keyboard.press('Escape')
    await tv.waitForTimeout(250)
    const url = origin+'phone.html#'+code
    const qr = QR(0,'M')
    qr.addData(url)
    qr.make()
    const n = qr.getModuleCount()
    // Check the rendered modules on the scaled TV against the exact phone URL.
    await tv.waitForTimeout(300)
    const frame = await tv.screenshot()
    const modules = await tv.evaluate(async ({data,n}) => {
      const img = new Image()
      img.src = 'data:image/png;base64,'+data
      await img.decode()
      const ctx = document.createElement('canvas').getContext('2d')!
      ctx.canvas.width = img.width
      ctx.canvas.height = img.height
      ctx.drawImage(img,0,0)
      const rgba = ctx.getImageData(0,0,img.width,img.height).data
      const pitch = 286/(n+8)
      return Array.from({length:n*n},(_,i) => {
        const x = Math.floor(.8*(268-143+pitch*(i%n+4.5)))
        const y = Math.floor(.8*(421-143+pitch*(Math.floor(i/n)+4.5)))
        return rgba[4*(y*img.width+x)] < 130
      })
    },{data:frame.toString('base64'),n})
    assert.equal(modules.filter((m,i) => m !== qr.isDark(Math.floor(i/n),i%n)).length,0)
    await tv.waitForFunction(() => Number(document.documentElement.dataset.samples)>0)
    console.log('Menu, settings, shelf and Copycats lobby opened.')
    async function phone() {
      const p = track(await browser.newPage({viewport:{width:360,height:790},isMobile:true,hasTouch:true}))
      await p.goto(url)
      await p.locator('#lobby').waitFor()
      return p
    }
    const one = await phone()
    assert.equal(await one.locator('#cast button').count(),cast.length)
    assert.deepEqual(await one.locator('#cast button').allTextContents(),cast.map(c=>c.name))
    for(const name of ['Lucky','Frisky','Pippin','Oregeno'])assert.ok(cast.some(c=>c.name===name))
    assert.ok(!cast.some(c=>['Snow','Maple'].includes(c.name)))
    await snap('phone',one)
    const sheet = await one.locator('.portrait').first().evaluate(el => getComputedStyle(el).backgroundImage)
    assert.ok(sheet.includes('games/copycats/art/cast.webp'))
    const fullName = 'W'.repeat(24)
    await one.locator('#name').fill(fullName)
    const meow = tv.waitForResponse(r => r.url().endsWith('/audio/joins/plum.wav'))
    await one.locator('#cast button').first().tap()
    assert.ok((await meow).ok())
    await wait(fullName)
    await one.locator('#profile').waitFor()
    assert.equal(await one.textContent('#greeting'),'You’re in!')
    assert.equal(await one.textContent('#displayName'),fullName)
    assert.ok(await one.evaluate(() => document.documentElement.scrollWidth<=innerWidth))
    await one.locator('#reactions button').last().tap()
    await press('Lock room')
    await wait(', locked')
    // Simulate a TV page being put into the back-forward cache while the room is locked.
    const token = () => one.evaluate(() => Object.entries(sessionStorage).find(([k]) => k.startsWith('sofapop-phaser-v2-'))?.[1])
    const before = await token()
    assert.ok(before)
    await tv.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})))
    await tv.waitForTimeout(600)
    await tv.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})))
    await tv.waitForFunction(expected => document.querySelector('#menu')?.getAttribute('aria-label') === expected,
      'Copycats, ready, '+code+', 1 / 10 joined, locked, '+fullName)
    await one.getByText('Seat 1',{exact:false}).first().waitFor()
    assert.equal(await token(),before)
    console.log('TV transport replacement restored the same seat and locked room.')

    const two = track(await browser.newPage({viewport:{width:320,height:650},isMobile:true,hasTouch:true}))
    await two.goto(origin+'phone.html')
    await two.fill('#entry',code.toLowerCase())
    await two.locator('#manual button').tap()
    await two.getByText('Room locked').waitFor()
    await two.locator('#waiting').waitFor()
    assert.ok(await two.evaluate(() => document.documentElement.scrollWidth<=innerWidth))
    await one.reload()
    await one.getByText('Seat 1',{exact:false}).first().waitFor()
    await wait('1 / 10 joined')
    await press('Unlock room')
    await two.locator('#cast button').nth(1).tap()
    await wait('2 / 10 joined')
    await two.locator('#edit').tap()
    await two.fill('#name','Test guest')
    await two.locator('#changes button').last().tap()
    await wait('Test guest')
    console.log('Phone reactions, long names, room lock and seat restoration passed.')
    const others = await Promise.all(Array.from({length:8},() => phone()))
    for (const [i,p] of others.entries()) {
      await p.locator('#cast button').nth(i+2).tap()
      await wait((i+3)+' / 10 joined')
    }
    await snap('full')
    const extra = await phone()
    await extra.getByText('All seats taken').waitFor()
    assert.equal(await extra.locator('#cast button').count(),0)
    await extra.locator('#waiting').waitFor()
    console.log('Ten live phone seats verified.')
    await Promise.all(others.map(p => p.close()))
    await press('Seat 1, '+fullName)
    await press('Remove')
    await wait('9 / 10 joined')
    await one.locator('#cast').waitFor()
    await extra.locator('#cast button:enabled').first().waitFor()
    assert.ok(await extra.locator('#waiting').isHidden())
    await extra.close()
    await two.locator('#reactions button').first().focus()
    await press('+ Join here')
    await snap('picker')
    await press('Use a custom name')
    await snap('keyboard')
    await tv.keyboard.press('ArrowRight')
    await tv.keyboard.press('Enter') // Q
    await tv.keyboard.type('uinn')
    await press('Done')
    await press(cast[0].name)
    await wait('10 / 10 joined')
    await wait('Quinn')
    await press('Seat 1, Quinn')
    await press('Rename')
    await press('Clear')
    await tv.keyboard.type('TV Guest')
    await press('Done')
    await wait('TV Guest')
    await two.getByText('TV Guest',{exact:true}).waitFor()
    assert.equal(await two.locator('#reactions button:focus').count(),1)
    console.log('TV name entry, directional controls and live rename passed.')
    await press('Change game')
    await press('Pick a game')
    await wait('Pick a game')
    assert.equal(await tv.locator('#menu').getAttribute('aria-description'),null,'The panel is gone for screen readers too')
    await one.getByText('Look at the TV!').waitFor()
    await press('Home')
    await press('End party')
    await one.getByText('Game over!').waitFor()
    await press('Host a party')
    assert.notEqual(await enter(),code)
    await wait('0 / 10 joined')
    const studio = track(await browser.newPage({viewport:{width:920,height:1024}}))
    await studio.goto(base+'studio.html')
    await studio.locator('#actors button').first().waitFor()
    assert.equal(await studio.locator('#actors button').count(),cast.length)
    assert.equal(await studio.locator('#tracks button').count(),tracks.length)
    await studio.locator('#tracks button').first().click()
    const preview = studio.waitForResponse(r => r.url().endsWith('/audio/joins/plum.wav'))
    await studio.locator('#preview').click()
    assert.ok((await preview).ok())
    await snap('studio',studio)
    await studio.close()
    assert.deepEqual(errors,[])
    console.log('Ten phones, removal, TV join, room closure and fresh room passed.')
  } finally {
    await browser.close()
  }
}
run().then(() => process.exit(0), e => { console.error(e); process.exit(1) })
