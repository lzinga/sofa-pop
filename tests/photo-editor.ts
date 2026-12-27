import { launch } from './launch'
import { cardAt } from './shelf'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import fs from 'node:fs'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { buildSync } from 'esbuild'
import { type Page } from 'playwright'
import { makeHost } from '../tools/serve'

/**
 * The Front Page Faces editor on the real phone page, driven by real touches, then ten phones that send
 * pictures at once, nine of them the worst possible, to one TV. SOFA_PREVIEW saves screenshots. SOFA_PART=editor|ten runs one half.
 */
const harness = `
import { masks, valid } from './games/front-page-faces/entry'
import { faceStep } from './games/front-page-faces/face'
import { round } from './games/front-page-faces/round'
window.__name = f => f // tsx wraps functions that tests pass to the page
const get = id => document.getElementById(id)
document.documentElement.style.setProperty('--accent','#ff78ae')
get('connect').hidden = true
const panel = get('round'), body = get('roundBody')
panel.hidden = false
panel.dataset.game = 'front-page-faces'
panel.dataset.phase = 'step'
panel.dataset.step = 'face'
panel.dataset.input = ''
get('roundHeading').classList.add('unseen')
let clean
window.masks = masks
window.sent = []
window.start = (step = 1,prompt = 'Your face when the cat knocks it over while staring at you') => {
  clean?.()
  body.replaceChildren()
  clean = faceStep(90).phone(body,{question:prompt,edition:step},entry => { window.sent.push(entry) },() => {})
}
window.valid = (answer,edition = 1) => valid(answer,{question:'',edition})
window.expire = () => faceStep(90).timeout()
window.endMatch = () => round.cleanup()
window.pixels = () => {
  const c = document.querySelector('.editor .canvas canvas')
  return c.getContext('2d').getImageData(0,0,480,480).data
}
window.keep = () => { window.kept = window.pixels().slice() }
// How much changed, near a path and far away from it.
window.compare = (path,near) => {
  const now = window.pixels(), out = {near:0,far:0,all:0}
  for (let y=0,o=0;y<480;y++) for (let x=0;x<480;x++,o+=4) {
    const d = Math.abs(now[o]-kept[o])+Math.abs(now[o+1]-kept[o+1])+Math.abs(now[o+2]-kept[o+2])
    if (!d) continue
    out.all++
    const away = Math.min(...path.map(([px,py]) => Math.hypot(px-x,py-y)))
    if (away > near) out.far++
    else if (d > 24) out.near++
  }
  return out
}
window.decode = async ({face}) => {
  const image = new Image()
  image.src = face
  await image.decode()
  const c = document.createElement('canvas')
  c.width = image.naturalWidth; c.height = image.naturalHeight
  const x = c.getContext('2d')
  x.drawImage(image,0,0)
  return x.getImageData(0,0,c.width,c.height)
}
window.start()
`

/** Four coloured quarters: red, green, blue and yellow, stored turned the way a phone stores them. */
async function quarters(page:Page,width:number,height:number,orientation:number) {
  const base64 = await page.evaluate(([w,h]) => {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const x = c.getContext('2d')!
    ;['#e00000','#00b000','#0000e0','#e0e000'].forEach((color,i) => {
      x.fillStyle = color
      x.fillRect(i%2*w/2,Math.floor(i/2)*h/2,w/2,h/2)
    })
    const data = c.toDataURL('image/jpeg',.8).split(',')[1]
    c.width = c.height = 0
    return data
  },[width,height])
  const jpeg = Buffer.from(base64,'base64')
  assert.ok(jpeg.length > 1000,'The test could not make a '+width+'x'+height+' photo')
  const exif = Buffer.from([0xff,0xe1,0,34,0x45,0x78,0x69,0x66,0,0,0x4d,0x4d,0,42,0,0,0,8,0,1,1,0x12,0,3,0,0,0,1,0,orientation,0,0,0,0,0,0])
  return Buffer.concat([jpeg.subarray(0,2),exif,jpeg.subarray(2)])
}

async function editor(base:string,script:string) {
  const browser = await launch()
  const errors:string[] = []
  try {
    const page = await browser.newPage({viewport:{width:390,height:664},deviceScaleFactor:2,isMobile:true,hasTouch:true})
    page.on('pageerror',e => errors.push(e.message))
    const html = fs.readFileSync(path.resolve(__dirname,'../phone.html'),'utf8').replace(/<script.*<\/script>/,'')
    await page.route('**/editor.html',route => route.fulfill({contentType:'text/html',body:html}))
    await page.goto(base+'editor.html')
    await page.addScriptTag({content:script})
    const snap = async (name:string) => {
      if (process.env.SOFA_PREVIEW) await page.screenshot({path:path.join(process.env.SOFA_PREVIEW,'editor-'+name+'.png')})
    }
    const run = <T>(code:string) => page.evaluate(code) as Promise<T>
    const canvas = page.locator('.editor .canvas canvas')
    const cdp = await page.context().newCDPSession(page)
    /** Touch the picture at points given in its own 480 by 480 space. */
    async function stroke(points:number[][],hold = 0) {
      const box = (await canvas.boundingBox())!
      const at = ([x,y]:number[]) => ({x:box.x+x*box.width/480,y:box.y+y*box.height/480})
      const touch = (type:'touchStart'|'touchMove'|'touchEnd',p?:number[]) =>
        cdp.send('Input.dispatchTouchEvent',{type,touchPoints:p ? [at(p)] : []})
      await touch('touchStart',points[0])
      for (let i=1;i<points.length;i++) for (let t=1;t<=6;t++)
        await touch('touchMove',[0,1].map(k => points[i-1][k]+(points[i][k]-points[i-1][k])*t/6))
      if (hold) await page.waitForTimeout(hold)
      await touch('touchEnd')
      await page.waitForTimeout(40)
    }
    const tap = (selector:string) => page.locator(selector).tap()
    const changed = (points:number[][],near:number) =>
      run<{near:number;far:number;all:number}>('window.compare('+JSON.stringify(points)+','+near+')')
    const same = async (what:string) => assert.equal((await changed([[0,0]],0)).all,0,what)
    /** The page fits sideways, and picture and tools share one screen. */
    async function fits(name:string,all = true) {
      const layout = await page.evaluate(() => {
        const r = (s:string) => document.querySelector(s)!.getBoundingClientRect()
        return {wide:document.documentElement.scrollWidth-innerWidth,high:innerHeight,
          picture:r('.editor .canvas canvas'),options:r('.options'),bar:r('.bar'),send:r('[data-print]')}
      })
      assert.ok(layout.wide <= 0,name+' scrolls sideways')
      assert.ok(Math.abs(layout.picture.width-layout.picture.height) < 2,name+' picture is not square')
      assert.ok(layout.picture.width >= 180,name+' picture is only '+layout.picture.width)
      assert.ok(layout.options.bottom <= layout.high && layout.bar.bottom <= layout.high,name+' loses the tools')
      if (all) assert.ok(layout.send.bottom <= layout.high,name+' hides Send at '+layout.send.bottom+' of '+layout.high)
      await snap(name)
      return Math.round(layout.picture.width)
    }

    await snap('pick')
    assert.ok(!await page.locator('[data-print]').isVisible())
    await page.setViewportSize({width:1000,height:1500})
    await page.locator('.faces').scrollIntoViewIfNeeded()
    await snap('faces')
    await page.setViewportSize({width:390,height:664})
    await tap('[data-mask=duchess]')
    await canvas.waitFor()
    console.log('Picture at 390x664: '+await fits('390'))

    // Every brush changes what is under the finger, and nothing far away.
    await run('window.keep()')
    const path1 = [[180,215],[260,150],[330,110]]
    const dense = path1.slice(1).flatMap(([x,y],i) => Array.from({length:9},(_,t) => [path1[i][0]+(x-path1[i][0])*t/8,path1[i][1]+(y-path1[i][1])*t/8]))
    const shots:[string,number[][],number][] = [['smudge',path1,0],['grow',[[300,215]],450],['shrink',[[240,300]],350],['swirl',[[240,250]],450]]
    for (const [tool,points,hold] of shots) {
      await tap('[data-tool='+tool+']')
      await stroke(points,hold)
      const seen = await changed(tool === 'smudge' ? dense : points,108)
      assert.ok(seen.near > 3000,tool+' changed only '+seen.near)
      assert.equal(seen.far,0,tool+' changed pixels far away')
      await snap(tool)
      await tap('[data-tool=undo]')
      await same('Undo after '+tool)
    }
    await tap('[data-tool=draw]')
    await tap('[data-ink="#1f7fe0"]')
    await stroke(path1)
    const drawn = await changed(dense,20)
    assert.ok(drawn.near > 1500 && drawn.far === 0,'draw '+JSON.stringify(drawn))
    await snap('draw')
    await tap('[data-tool=undo]')
    await same('Undo after draw')

    // Stickers drop on the face, then drag, turn, resize and go in the bin.
    await tap('[data-tool=sticker]')
    const ids = await page.locator('[data-stamp]').evaluateAll(all => all.map(b => (b as HTMLElement).dataset.stamp!))
    for (const id of ids) {
      await tap('[data-stamp='+id+']')
      assert.ok((await changed([[240,240]],400)).near > 1500,id+' is not visible')
      await tap('[data-tool=undo]')
      await same('Undo after '+id)
    }
    await tap('[data-stamp=nose]')
    await stroke([[240,268],[120,120]])
    await stroke([[120+68,120+68],[120+130,120+130]])
    await snap('sticker')
    const nose = await changed([[120,120]],200)
    assert.ok(nose.near > 9000 && nose.far === 0,'nose '+JSON.stringify(nose))
    // Clamped to the corner of the picture, the bin still works.
    await stroke([[27,27]])
    await same('The bin')
    for (let i=0;i<4;i++) await tap('[data-tool=undo]')
    await same('Undo after sticker moves')
    assert.ok(await page.locator('[data-tool=undo]').isDisabled())

    await tap('[data-tool=magic]')
    for (const effect of ['head','eyes','squish','funhouse']) {
      await tap('[data-effect='+effect+']')
      assert.ok((await changed([[240,240]],400)).near > 5000,effect)
      await page.waitForTimeout(450)
      await snap('magic-'+effect)
      await tap('[data-tool=undo]')
      await same('Undo after '+effect)
    }

    // A dozen steps back lands exactly on the original.
    await tap('[data-tool=smudge]')
    for (let i=0;i<12;i++) await stroke([[150+i*15,200],[200+i*10,280]])
    for (let i=0;i<12;i++) await tap('[data-tool=undo]')
    await same('Twelve undos')

    // Start over is one step too.
    await stroke(path1)
    await tap('[data-tool=sticker]')
    await tap('[data-stamp=crown]')
    await tap('[data-restart]')
    await same('Start over')
    await tap('[data-tool=undo]')
    assert.ok((await changed([[240,240]],400)).near > 3000,'Undo brings the edits back')

    // A finger on the picture never moves the page, even when there is somewhere to go.
    await page.setViewportSize({width:320,height:430})
    await fits('short',false)
    await page.evaluate(() => scrollTo(0,30))
    const before = await page.evaluate(() => scrollY)
    await tap('[data-tool=smudge]')
    const placed = await page.evaluate(() => scrollY)
    await stroke([[240,120],[240,440]])
    await stroke([[240,440],[240,80]])
    assert.equal(await page.evaluate(() => scrollY),placed,'The page moved under the finger')
    assert.ok(before > 0,'The short page should scroll')
    assert.equal(await page.evaluate(() => visualViewport?.scale ?? 1),1)

    // Turning the phone keeps the picture.
    await run('window.keep()')
    await page.setViewportSize({width:320,height:568})
    console.log('Picture at 320x568: '+await fits('320'))
    await page.setViewportSize({width:740,height:340})
    console.log('Picture at 740x340: '+await fits('landscape'))
    await page.setViewportSize({width:568,height:290})
    await fits('landscape-small')
    await same('Turning the phone')
    await tap('[data-tool=draw]')
    await stroke([[60,60],[120,60]])
    assert.ok((await changed([[60,60],[80,60],[100,60],[120,60]],24)).near > 800,'Touches miss after turning')
    await page.setViewportSize({width:390,height:664})

    // The sent picture is what the player saw, and sending twice after a refusal works.
    await tap('[data-tool=sticker]')
    await tap('[data-stamp=shades]')
    await stroke([[240,214],[250,300]])
    await tap('.quote button')
    await snap('ready')
    // Another tool puts the handles away.
    await tap('[data-tool=draw]')
    await run('window.keep()')
    await tap('[data-print]')
    await tap('[data-print]')
    const sent = await run<{valid:boolean;same:boolean;size:number;width:number;off:number;quote:string}>(`(async () => {
      const [a,b] = window.sent, image = await window.decode(b)
      let off = 0
      for (let i=0;i<image.data.length;i++) off += Math.abs(image.data[i]-window.kept[i])
      return {valid:window.valid(a),same:JSON.stringify(a) === JSON.stringify(b),size:a.face.length,width:image.width,off:off/(480*480*3),quote:a.quote ?? ''}
    })()`)
    assert.ok(sent.valid && sent.same && sent.quote,JSON.stringify(sent))
    assert.equal(sent.width,480)
    assert.ok(sent.off < 4,'The sent picture differs by '+sent.off)
    console.log('Sent '+sent.size+' characters, '+sent.off.toFixed(2)+' of 255 away from the screen.')

    // The last round offers earlier faces, a new match does not.
    await run('window.start(4)')
    assert.equal(await page.locator('[data-earlier]').count(),1)
    await snap('final-pick')
    await tap('[data-earlier]')
    await canvas.waitFor()
    assert.ok((await changed([[240,240]],400)).all < 480*480)
    await tap('[data-swap]')
    await page.locator('.keep').waitFor()
    await snap('swap')
    await tap('.keep')
    await canvas.waitFor()
    // Only a reworked face names its round, so the TV can show the old one beside it.
    await tap('[data-restart]')
    await tap('[data-print]')
    assert.ok(await run<boolean>('window.sent.at(-1).from === 1 && window.sent.at(-1).face.startsWith("data:image")'))
    await tap('[data-swap]')
    await tap('[data-mask=cat]')
    await canvas.waitFor()
    await tap('[data-print]')
    assert.ok(await run<boolean>('!("from" in window.sent.at(-1)) && window.sent.at(-1).face.startsWith("data:image")'))
    await run('window.endMatch()')
    await run('window.start(4)')
    assert.equal(await page.locator('[data-earlier]').count(),0)
    assert.ok(await run<boolean>('Array.from({length:40},window.expire).every(v=>window.valid(v) && masks.has(v.face))'))

    // Photos: turned by the camera, enormous, or not photos at all.
    const gallery = page.locator('input[type=file]:not([capture])')
    const corners = () => run<string>(`(() => {
      const p = window.pixels(), name = (x,y) => {
        const o = (y*480+x)*4, [r,g,b] = [p[o],p[o+1],p[o+2]].map(v => v > 110)
        return r && g ? 'yellow' : r ? 'red' : g ? 'green' : b ? 'blue' : 'none'
      }
      return [name(90,90),name(390,90),name(90,400),name(390,400)].join(' ')
    })()`)
    const cases:[string,number,number,number,string][] = [
      ['EXIF 1',800,600,1,'red green blue yellow'],
      ['EXIF 6',800,600,6,'blue red yellow green'],
      ['EXIF 8',800,600,8,'green yellow red blue'],
      ['12 MP',4000,3000,6,'blue red yellow green'],
      ['50 MP',8160,6120,6,'blue red yellow green'],
      ['200 MP',16320,12240,6,'blue red yellow green'],
    ]
    for (const [name,w,h,orientation,expected] of cases) {
      await run('window.start(1)')
      const buffer = await quarters(page,w,h,orientation)
      const began = Date.now()
      await gallery.setInputFiles({name:'photo.jpg',mimeType:'image/jpeg',buffer})
      await canvas.waitFor({timeout:60000})
      assert.equal(await corners(),expected,name)
      if(name==='EXIF 1'){
        await fits('crop')
        const slider=page.getByRole('slider',{name:'Zoom'})
        const box=(await canvas.boundingBox())!
        const pinch=(type:'touchStart'|'touchMove'|'touchEnd',gap:number)=>cdp.send('Input.dispatchTouchEvent',{
          type,touchPoints:gap ? [-1,1].map((sign,i)=>({id:i+1,x:box.x+box.width*(.5+gap*sign),y:box.y+box.height/2})) : []
        })
        await pinch('touchStart',.1)
        await pinch('touchMove',.3)
        await pinch('touchEnd',0)
        assert.ok(Number(await slider.inputValue())>250)
        await stroke([[30,30],[450,450]])
        assert.equal(await corners(),'red red red red')
        await page.getByText('Reset',{exact:true}).tap()
        assert.equal(await corners(),expected)
        await slider.press('End')
        assert.equal(await slider.inputValue(),'400')
        await page.getByText('Decorate',{exact:true}).tap()
        await tap('[data-tool=draw]')
        await stroke([[40,380],[160,380]])
        await tap('[data-tool=sticker]')
        await tap('[data-stamp=moustache]')
        await tap('[data-tool=smudge]')
        await run('window.keep()')
        await tap('.reframe')
        await same('Reframe preserves sticker and ink')
        await stroke([[450,450],[30,30]])
        await page.getByText('Decorate',{exact:true}).tap()
        assert.ok((await changed([[240,240]],480)).all>10000)
        assert.equal(await run('window.pixels()[(380*480+100)*4+1]'),32)
        await tap('[data-tool=undo]')
        await same('Undo restores original crop')
        await fits('photo-edit')
      }
      console.log(name+' opened upright in '+(Date.now()-began)+' ms.')
    }
    await run('window.start(1)')
    await gallery.setInputFiles({name:'photo.jpg',mimeType:'image/jpeg',buffer:Buffer.from('not a photo')})
    await page.locator('.status').filter({hasText:'Try another one'}).waitFor()
    assert.ok(!await page.locator('[data-print]').isVisible())

    await gallery.setInputFiles({name:'photo.heic',mimeType:'image/heic',buffer:Buffer.from('not a photo')})
    await page.locator('.status').filter({hasText:'Try a screenshot'}).waitFor()

    // The camera needs the memory more than the undo list does. The picture itself stays.
    await tap('[data-mask=cat]')
    await tap('[data-tool=smudge]')
    await stroke(path1)
    await run('window.keep()')
    await tap('[data-swap]')
    const camera = page.waitForEvent('filechooser')
    await page.getByText('Take selfie').tap()
    await camera
    await tap('.keep')
    await same('Opening the camera')
    assert.ok(await page.locator('[data-tool=undo]').isDisabled())
    await tap('[data-restart]')
    assert.ok((await changed([[240,240]],400)).all > 3000,'Start over still works')
    await tap('[data-tool=undo]')
    await same('Undo after the camera')
    await run('window.start(1)')

    // Pure noise is the hardest thing to squeeze. It must still fit.
    await gallery.setInputFiles({name:'noise.png',mimeType:'image/png',buffer:await noise(page)})
    await canvas.waitFor()
    await run('window.sent.length = 0')
    await tap('[data-print]')
    const worst = await run<{ok:boolean;size:number}>('({ok:window.valid(window.sent[0]),size:JSON.stringify(window.sent[0]).length})')
    assert.ok(worst.ok,JSON.stringify(worst))
    console.log('Pure noise sends as '+worst.size+' characters.')
    await page.evaluate('window.start(1)')
    await tap('[data-mask=granny]')
    await tap('[data-tool=grow]')
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
    const frames = await Promise.all([
      run<number[]>('new Promise(done => { const t = []; const f = n => { t.push(n); t.length < 45 ? requestAnimationFrame(f) : done(t) }; requestAnimationFrame(f) })'),
      stroke([[240,215],[200,250],[280,260]],600)])
    const gaps = frames[0].slice(1).map((t,i) => t-frames[0][i]).sort((a,b) => a-b)
    console.log('Growing with a CPU four times slower: median frame '+gaps[22].toFixed(1)+' ms, slowest '+gaps.at(-1)!.toFixed(1)+' ms.')
    await cdp.send('Emulation.setCPUThrottlingRate',{rate:1})
    assert.deepEqual(errors,[])
    // Hosted selfie uses a low-resolution in-page stream. No physical camera or photo needed.
    const secure='https://editor.example/'
    await page.route(secure,r=>r.fulfill({contentType:'text/html',body:html}))
    await page.route(secure+'phone.css',async r=>r.fulfill({contentType:'text/css',body:await (await page.request.get(base+'phone.css')).text()}))
    await page.goto(secure)
    await page.addScriptTag({content:script})
    await run(`navigator.mediaDevices.getUserMedia=async opts=>{
      if(opts.audio!==false || opts.video.width.ideal!==640)throw Error('Wrong constraints')
      const canvas=window.camera=document.createElement('canvas')
      canvas.width=640
      canvas.height=480
      window.live=canvas.captureStream(10)
      canvas.getContext('2d').fillRect(0,0,320,480)
      return window.live
    }`)
    await page.getByText('Take selfie').tap()
    await page.getByText('Take photo').tap()
    await canvas.waitFor()
    assert.ok(await run<boolean>('!window.live.active && !window.sent.length'))
    await tap('[data-swap]')
    await page.getByText('Take selfie').tap()
    await page.locator('.selfie video').waitFor()
    await run('window.start(2)')
    assert.ok(await run<boolean>('!window.live.active && !window.sent.length'))
    await run("navigator.mediaDevices.getUserMedia=async()=>{throw Error('Declined')}")
    await page.getByText('Take selfie').tap()
    await page.getByText('Camera unavailable',{exact:false}).waitFor()
    await page.getByText('Gallery',{exact:true}).waitFor()
    assert.deepEqual(errors,[])
    console.log('The photo editor passed.')
  } finally { await browser.close() }
}

/** Random dots, the worst case for a JPEG. */
async function noise(page:Page) {
  return Buffer.from(await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 480
    const x = c.getContext('2d')!, p = x.createImageData(480,480)
    for (let i=0;i<p.data.length;i++) p.data[i] = i%4 === 3 ? 255 : Math.random()*256
    x.putImageData(p,0,0)
    return c.toDataURL('image/png').split(',')[1]
  }),'base64')
}

/** Ten real PeerJS phones send at the same moment. */
async function ten(base:string) {
  const { origin } = await (await fetch(base+'discovery')).json()
  const browser = await launch('--host-resolver-rules=MAP *.local 127.0.0.1')
  const errors:string[] = []
  try {
    const tv = await browser.newPage({viewport:{width:1280,height:720}})
    tv.on('pageerror',e => errors.push(e.message))
    const screen = async (name:string) => {
      const label = tv.locator('canvas[aria-label*="'+name+'"]')
      await label.waitFor({timeout:60000})
      return (await label.getAttribute('aria-label'))!
    }
    const press = async (x:number,y:number) => {
      await tv.mouse.click(x*.8,y*.8)
      await tv.mouse.move(4,4)
      await tv.waitForTimeout(300)
    }
    await tv.goto(base)
    await screen('Host a party')
    await press(335,572)
    await screen('Pick a game')
    await tv.waitForTimeout(700)
    await press(...cardAt('Front Page Faces'))
    await screen('Front Page Faces. Play')
    await tv.waitForTimeout(500)
    await press(790,408)
    const code = (await screen('Front Page Faces, ready')).split(', ')[2]
    const phones:Page[] = []
    for (let i=0;i<10;i++) {
      const phone = await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true})
      phone.on('pageerror',e => errors.push(e.message))
      await phone.goto(origin+'phone.html#'+code)
      await phone.locator('#cast button').nth(i).tap()
      await phone.locator('#profile').waitFor()
      phones.push(phone)
    }
    await screen('10 / 10 joined')
    await phones[0].locator('#hostNext:enabled').tap()
    await tv.locator('#partyRound[data-phase=guide]').waitFor()
    await tv.click('#next')
    await tv.locator('#partyRound[data-phase=brief]').waitFor()
    await tv.click('#tvMenu')
    await tv.click('#next:enabled')
    for (const [i,phone] of phones.entries()) {
      if (i === 2) {
        // One proper masterpiece among the noise.
        await phone.locator('[data-mask=granny]').tap()
        await phone.locator('[data-tool=grow]').tap()
        const box = (await phone.locator('.editor .canvas canvas').boundingBox())!
        for (let n=0;n<3;n++) await phone.touchscreen.tap(box.x+box.width*.64,box.y+box.height*.45)
        await phone.locator('[data-tool=swirl]').tap()
        for (let n=0;n<2;n++) await phone.touchscreen.tap(box.x+box.width*.5,box.y+box.height*.7)
        await phone.locator('[data-tool=sticker]').tap()
        await phone.locator('[data-stamp=moustache]').tap()
        await phone.locator('.quote button').tap()
        continue
      }
      await phone.locator('input[type=file]:not([capture])').setInputFiles({name:'noise.png',mimeType:'image/png',buffer:await noise(phone)})
      await phone.locator('[data-print]').waitFor()
    }
    const began = Date.now()
    await Promise.all(phones.map(p => p.locator('[data-print]').evaluate(b => (b as HTMLButtonElement).click())))
    await Promise.all(phones.map(p => p.locator('#round[data-sent=true],#round[data-phase=wait]').first().waitFor({timeout:30000})))
    console.log('Nine noisy pictures and one edited one arrived in '+(Date.now()-began)+' ms.')
    // Nobody touches the TV from here. Every paper opens by itself before the vote.
    const opened = new Set<string>()
    while (!await tv.locator('#partyRound[data-step=vote]:not(:has(.rolled))').count()) {
      const byline = await tv.locator('.doorstep .byline').textContent({timeout:300}).catch(() => null)
      if (byline && !opened.has(byline)) {
        opened.add(byline)
        if (opened.size === 3 && process.env.SOFA_PREVIEW) await tv.waitForTimeout(700).then(() => tv.screenshot({path:path.join(process.env.SOFA_PREVIEW!,'ten-doorstep.png')}))
      }
      assert.ok(Date.now()-began < 90000,'The reveal never finished')
      await tv.waitForTimeout(150)
    }
    assert.equal(opened.size,10,[...opened].join())
    const sizes = await tv.locator('#partyRound article img').evaluateAll(all => all.map(i => (i as HTMLImageElement).naturalWidth))
    assert.deepEqual(sizes,Array(10).fill(480))
    if (process.env.SOFA_PREVIEW) await tv.screenshot({path:path.join(process.env.SOFA_PREVIEW,'ten-vote.png')})
    await Promise.all(phones.map(p => p.locator('#round [data-pick]').first().waitFor()))
    console.log('Ten pictures were revealed one by one in '+Math.round((Date.now()-began)/1000)+' s, then the vote opened.')
    assert.deepEqual(errors,[])
  } finally { await browser.close() }
}

async function run() {
  const server = makeHost(false)
  server.listen(0)
  await once(server,'listening')
  const base = 'http://localhost:'+(server.address() as AddressInfo).port+'/'
  const root = path.resolve(__dirname,'..')
  if (process.env.SOFA_PART !== 'ten') await editor(base,buildSync({
    stdin:{contents:harness,resolveDir:root,loader:'js'},absWorkingDir:root,bundle:true,write:false,
    target:'es2020',format:'iife',logLevel:'error'
  }).outputFiles[0].text)
  if (process.env.SOFA_PART !== 'editor') await ten(base)
}
run().then(() => process.exit(0),e => { console.error(e); process.exit(1) })
