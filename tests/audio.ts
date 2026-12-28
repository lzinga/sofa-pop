import { effects } from '../src/audio/round'
import { launch } from './launch'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { makeHost } from '../tools/serve'

async function run() {
  const server = makeHost(false)
  server.listen(0)
  await once(server,'listening')
  const browser = await launch()
  try {
    const studio = await browser.newPage()
    const errors: string[] = []
    studio.on('pageerror',error => errors.push(error.message))
    const base = 'http://localhost:'+(server.address() as AddressInfo).port+'/'
    await studio.goto(base+'studio.html')
    const kind = studio.locator('#kind')
    const file = studio.locator('#file')
    const result = (text:string) => studio.locator('#result',{hasText:text}).waitFor()
    await studio.locator('#actors button').first().waitFor()
    await studio.selectOption('#collection','games/copycats')
    await studio.selectOption('#category','Hosts')
    await studio.click('#variants')
    await studio.fill('#find','caught')
    assert.equal(await studio.locator('.clip').count(),2)
    await studio.locator('.star').first().click()
    await studio.click('#listen')
    await studio.click('#listen')
    assert.equal(await studio.innerText('#listen'),'Resume')
    await studio.click('#listen')
    await studio.locator('#now').filter({hasText:'2 / 2'}).waitFor({timeout:12000})
    await studio.click('#halt')
    await studio.reload()
    await studio.click('#stars')
    assert.equal(await studio.locator('.clip').count(),1)
    // Every recorded round moment must resolve below the project path too.
    for (const [event,cue] of Object.entries(effects)) if (cue && 'sample' in cue) {
      const clip = studio.waitForResponse(r => r.url() === base+cue.sample)
      await studio.click('[data-effect='+event+']')
      assert.ok((await clip).ok())
    }
    // Exercise each game's synthesized button and timer cues in the local studio.
    for(const option of await studio.locator('#theme option').all()){
      await studio.selectOption('#theme',await option.getAttribute('value') ?? '')
      await studio.locator('#buttons button').filter({hasText:'Select'}).click()
      for(const event of ['tick','hurry','doubleTick','timeout','extended','sent','voted']){
        await studio.click('[data-effect='+event+']')
      }
    }
    const wave = studio.waitForResponse(r=>r.url().endsWith('/audio/joins/plum.wav'))
    await studio.click('#preview')
    const data = await (await wave).body()
    await kind.selectOption('clip')
    await file.setInputFiles({name:'invalid.wav',mimeType:'audio/wav',buffer:Buffer.from('invalid')})
    await result('Cannot read')
    await studio.click('#save')
    await result('Choose an audio file first')
    await file.setInputFiles({name:'test.wav',mimeType:'audio/wav',buffer:data})
    await result('Clip ready')
    await studio.locator('#pitch').press('End')
    await studio.click('#save')
    await result('Saved for Plum')
    await studio.reload()
    await studio.locator('#actors button').first().waitFor()
    assert.equal(await kind.inputValue(),'clip')
    assert.equal(await studio.inputValue('#pitch'),'12')
    await studio.locator('#volume').press('Home')
    await studio.click('#preview')
    await result('Preview is muted')
    await studio.locator('#volume').press('End')
    await studio.click('#preview')
    await studio.click('#reset')
    assert.equal(await kind.inputValue(),'signature')
    assert.equal(await studio.inputValue('#pitch'),'0')
    assert.deepEqual(errors,[])
    console.log('Audio preview, invalid clip rejection, local save, pitch, mute and reset passed.')
  } finally {
    await browser.close()
    server.close()
  }
}
run().then(()=>process.exit(0),error=>{console.error(error);process.exit(1)})
