import assert from 'node:assert/strict'
import { once } from 'node:events'
import fs from 'node:fs'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import type { Page } from 'playwright'
import { games } from '../src/catalog'
import { preview } from '../tools/build'
import { makeHost } from '../tools/serve'
import { launch } from './launch'

const root=path.resolve(__dirname,'..')
/** Looks like a save to the server, and changes nothing. */
const touch=(file:string)=>fs.utimesSync(path.join(root,file),new Date(),new Date())

/** The Screens page: every screen of every game made from steps, a phone that answers, and saved files. */
async function run() {
  assert.ok(!fs.readdirSync(preview()).some(file=>file.startsWith('screens')),'the public site has no Screens page')
  const server=makeHost(false)
  server.listen(0)
  await once(server,'listening')
  const base='http://localhost:'+(server.address() as AddressInfo).port+'/screens.html#'
  const browser=await launch(), errors:string[]=[]
  const ready=(page:Page)=>page.locator('body[data-ready]').waitFor()
  const open=async(place:string)=>{
    const page=await browser.newPage({viewport:{width:1500,height:900}})
    page.on('pageerror',e=>errors.push(place+': '+e.message))
    await page.goto(base+place)
    await ready(page)
    return page
  }
  try {
    const made=games.filter(g=>g.play && (!process.env.SOFA_GAME || g.id===process.env.SOFA_GAME))
    await Promise.all(made.flatMap(game=>[game.minPlayers,game.maxPlayers].map(async size=>{
      const page=await open('game='+game.id+'&players='+size), stage=page.frameLocator('#tv')
      const names=await page.locator('#moment option').allTextContents()
      assert.ok(names.length>5 && (game.play!.credits?/^Credits \d+$/:/^Final scores$/).test(names.at(-1)!),game.id+' plays to the end')
      for(const [i,name] of names.entries()) {
        assert.equal(await page.locator('#moment').inputValue(),String(i))
        assert.ok(await stage.locator('#partyRound').isVisible(),game.id+' '+name)
        if(fs.existsSync(path.join(root,'games',game.id,'backdrop.tsx'))) {
          const scene=stage.locator('.backdrop')
          assert.equal(await scene.count(),1,'one scene behind '+name)
          assert.equal(await scene.getAttribute('data-phase'),await stage.locator('#partyRound').getAttribute('data-phase'),'the scene follows '+name)
        }
        for(const bar of await stage.locator('#partyRound main').evaluateAll(all=>all.map(m=>getComputedStyle(m).scrollbarWidth)))
          assert.equal(bar,'none','no scrollbar while cards fly in')
        if(process.env.SOFA_PREVIEW) await page.screenshot({path:path.join(process.env.SOFA_PREVIEW,'screens-'+game.id+'-'+size+'-'+i+'.png')})
        if(i===names.length-1) break
        await page.locator('#next').click()
        await page.waitForFunction(n=>'ready' in document.body.dataset && (document.querySelector('#moment') as HTMLSelectElement).value===n,String(i+1))
      }
      console.log(game.id+' with '+size+' players: '+names.length+' screens.')
      await page.close()
    })))

    const page=await open('game=copycats&players=4'), phone=page.frameLocator('#phone'), stage=page.frameLocator('#tv')
    const snack=(await page.locator('#moment option').allTextContents()).findIndex(name=>name.endsWith('. snack'))
    await page.locator('#moment').selectOption(String(snack))
    const choices=phone.locator('[data-snack]')
    await choices.first().click()
    await choices.nth(3).click()
    assert.ok(await choices.nth(5).isDisabled(),'two snacks at most')
    await choices.first().click()
    assert.ok(await phone.getByText('Pick 1 more').isDisabled())
    await choices.nth(6).click()
    await phone.getByText('Send snacks').click()
    await phone.getByText('Sent!').waitFor()
    await stage.locator('[data-seat="1"].sent').waitFor()
    assert.equal(await choices.count(),0,'the screen is gone after sending')

    // New styles keep the page as it is, down to the answer that was just sent.
    await page.evaluate(()=>{(window as any).same=true})
    touch('src/kit.scss')
    await stage.locator('link[href*="round.css?v="]').waitFor({state:'attached'})
    await phone.locator('link[href*="phone.css?v="]').waitFor({state:'attached'})
    assert.ok(await stage.locator('[data-seat="1"].sent').isVisible())
    assert.ok(await page.evaluate(()=>(window as any).same))
    // New code reloads it in the same place.
    touch('games/copycats/pantry.tsx')
    await page.waitForFunction(()=>!(window as any).same)
    await ready(page)
    assert.equal(await page.locator('#moment').inputValue(),String(snack))
    await choices.first().waitFor()
    assert.deepEqual(errors,[])
    console.log('The phone answers, styles update in place and code reloads the same screen.')
  } finally {
    await browser.close()
    server.close()
  }
}
run().then(()=>process.exit(0),e=>{console.error(e);process.exit(1)})
