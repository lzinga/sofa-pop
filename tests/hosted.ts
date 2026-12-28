import type { WebSocketRoute } from 'playwright'
import { invite } from '../core/net/invite'
import { launch } from './launch'
import { menuOf } from './menu'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { games } from '../src/catalog'

// Serve the release files directly through Playwright, with no dev server,
// Pages account or external requests. Root-relative assets must fail here.
async function run() {
  const root = path.resolve('dist')
  assert.ok(existsSync(path.join(root,'.nojekyll')), 'Run npm run build first')
  const tvBundle=readFileSync(path.join(root,'bundles','tv.js'),'utf8')
  for (const tool of ['studio','practice']) {
    assert.ok(!tvBundle.includes(tool+'.html'),tool+' link must stay local')
    assert.ok(!existsSync(path.join(root,tool+'.html')),tool+' page must stay local')
    assert.ok(!existsSync(path.join(root,'bundles',tool+'.js')),tool+' bundle must stay local')
  }
  const base = 'https://family.example/Party-Pack/'
  const browser = await launch()
  try {
    const ctx = await browser.newContext({viewport:{width:1280,height:720}, serviceWorkers:'block'})
    const errors: string[] = []
    ctx.on('weberror', e => errors.push(e.error().message))
    // In-memory signaling only. WebRTC data channels are real.
    const peers=new Map<string,WebSocketRoute>()
    const signals:string[]=[]
    let ids=0
    await ctx.routeWebSocket('wss://0.peerjs.com/**',ws=>{
      const id=new URL(ws.url()).searchParams.get('id')!
      peers.set(id,ws)
      signals.push(ws.url())
      ws.onMessage(raw=>{
        signals.push(String(raw))
        const message=JSON.parse(String(raw))
        if(message.dst)peers.get(message.dst)?.send(JSON.stringify({...message,src:id}))
      })
      ws.send(JSON.stringify({type:'OPEN'}))
    })
    await ctx.route('**/*', async route => {
      signals.push(route.request().url(),route.request().headers().referer||'')
      if(route.request().url().startsWith('https://0.peerjs.com/peerjs/id'))
        return route.fulfill({body:'test-'+(++ids),headers:{'Access-Control-Allow-Origin':'*'}})
      const url = route.request().url().split('?')[0]
      const file = path.resolve(root,decodeURIComponent(url.slice(base.length)) || 'index.html')
      if (!url.startsWith(base) || !file.startsWith(root+path.sep) || !existsSync(file)) {
        errors.push('Unexpected or missing asset ' + url)
        return route.fulfill({status:404})
      }
      await route.fulfill({path:file})
    })
    const tv = await ctx.newPage()
    const {screen,press} = menuOf(tv)
    await tv.goto(base)
    await screen('Host a party')
    await press('Settings')
    assert.equal(await tv.locator('.settings .studio').count(),0)
    await press('Done')
    await press('Host a party')
    await screen('Pick a game')
    assert.equal(await tv.locator('.shelf .practice').count(),0)
    await press('Copycats')
    await screen('Copycats. Play')

    const phone = await ctx.newPage()
    await phone.setViewportSize({width:320,height:568})
    await phone.goto(base+'phone.html')
    await phone.locator('#entry').fill('000000')
    await phone.locator('#manual button').click()
    await phone.locator('#hint',{hasText:'Check the four groups'}).waitFor()

    await press('Play')
    const code=(await screen('Copycats, ready')).split(', ')[2]
    assert.ok(/^[A-Z2-9]{16}$/.test(code))
    await phone.goto(base+'phone.html#'+code)
    await phone.locator('#cast button').first().click()
    await phone.locator('#badge').filter({hasText:'Seat 1'}).waitFor()
    await phone.reload()
    await phone.locator('#badge').filter({hasText:'Seat 1'}).waitFor()
    assert.ok(!phone.url().includes('#'))
    const saved=await phone.evaluate(()=>JSON.stringify([localStorage,sessionStorage,history.state]))
    assert.ok(!saved.includes(code))
    const ticket=invite(code)
    assert.ok(signals.some(v=>v.includes(ticket.route)))
    assert.ok(signals.every(v=>!v.includes(code)&&!v.includes(ticket.proof)))
    console.log('Hosted join and reload passed without exposing the invite in signaling, HTTP or browser storage.')
    // The game still serves sound assets below the Pages project path.
    for (const file of ['games/copycats/audio/joins/plum.wav','games/copycats/audio/ui/copycats-rules-intro-1.mp3','src/audio/ui/pop.mp3']) {
      const bytes=await tv.evaluate(async path=>{
        const response=await fetch(path)
        return response.ok ? (await response.arrayBuffer()).byteLength : 0
      },file)
      assert.ok(bytes>0,file)
    }
    const grid=await ctx.newPage()
    await grid.goto(base+'grid.html?game=copycats')
    await grid.getByText('Pippin',{exact:true}).waitFor()
    assert.equal(await grid.locator('figure').count(),games.find(g=>g.id==='copycats')!.cast.length)
    await grid.evaluate(()=>document.fonts.ready)
    await grid.setViewportSize({width:1280,height:800})
    if(process.env.SOFA_PREVIEW) await grid.screenshot({path:path.join(process.env.SOFA_PREVIEW,'roster.png'),fullPage:true})
    await grid.setViewportSize({width:320,height:640})
    assert.ok(await grid.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.deepEqual(errors,[])
    console.log('Static subpath passed for TV, shelf, Copycats title, phone entry, game audio and roster.')
  } finally {
    await browser.close()
  }
}

run().catch(error => { console.error(error); process.exitCode = 1 })
