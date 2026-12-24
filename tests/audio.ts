import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import { chromium } from 'playwright'
import { makeHost } from '../tools/serve'

async function run() {
  const server = makeHost(false)
  server.listen(0)
  await once(server,'listening')
  const browser = await chromium.launch({executablePath:process.env.SOFA_CHROMIUM || undefined})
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
