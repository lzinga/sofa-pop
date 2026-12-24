import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

// Serve the release files directly through Playwright, with no dev server,
// Pages account or external requests. Root-relative assets must fail here.
async function run() {
  const root = path.resolve('dist')
  assert.ok(existsSync(path.join(root,'.nojekyll')), 'Run npm run build first')
  const base = 'https://family.example/Party-Pack-Phaser/'
  const browser = await chromium.launch({
    executablePath: process.env.SOFA_CHROMIUM || undefined,
    args: ['--enable-unsafe-swiftshader']
  })
  try {
    const ctx = await browser.newContext({viewport:{width:1280,height:720}, serviceWorkers:'block'})
    const errors: string[] = []
    ctx.on('weberror', e => errors.push(e.error().message))
    await ctx.route('**/*', async route => {
      const url = route.request().url().split('?')[0]
      const file = path.resolve(root,decodeURIComponent(url.slice(base.length)) || 'index.html')
      if (!url.startsWith(base) || !file.startsWith(root+path.sep) || !existsSync(file)) {
        errors.push('Unexpected or missing asset ' + url)
        return route.fulfill({status:404})
      }
      await route.fulfill({path:file})
    })
    const tv = await ctx.newPage()
    const screen = (text:string) => tv.locator('canvas[aria-label*="'+text+'"]').waitFor()
    await tv.goto(base)
    await screen('Host a party')
    await tv.mouse.click(268,458)
    await screen('Pick a game')
    await tv.waitForTimeout(650)
    await tv.mouse.click(248,392)
    await screen('Copycats. Play')

    const phone = await ctx.newPage()
    await phone.setViewportSize({width:320,height:568})
    await phone.goto(base+'phone.html')
    await phone.locator('#entry').fill('000000')
    await phone.locator('#manual button').click()
    await phone.locator('#hint',{hasText:'Check the six characters'}).waitFor()

    const studio = await ctx.newPage()
    await studio.goto(base+'studio.html')
    await studio.locator('#actors button').first().waitFor()
    const wave = studio.waitForResponse(r => r.url() === base+'games/copycats/audio/joins/plum.wav')
    await studio.click('#preview')
    assert.equal((await (await wave).body()).toString('ascii',0,4),'RIFF')
    const grid=await ctx.newPage()
    await grid.goto(base+await studio.getAttribute('#grid','href'))
    await grid.getByText('Pippin',{exact:true}).waitFor()
    assert.equal(await grid.locator('figure').count(),await studio.locator('#actors button').count())
    await grid.evaluate(()=>document.fonts.ready)
    await grid.setViewportSize({width:1280,height:800})
    if(process.env.SOFA_PREVIEW) await grid.screenshot({path:path.join(process.env.SOFA_PREVIEW,'roster.png'),fullPage:true})
    await grid.setViewportSize({width:320,height:640})
    assert.ok(await grid.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    assert.deepEqual(errors,[])
    console.log('Static subpath passed for TV, shelf, Copycats title, phone entry, studio audio and roster.')
  } finally {
    await browser.close()
  }
}

run().catch(error => { console.error(error); process.exitCode = 1 })
