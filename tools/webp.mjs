// Runs on its own, because the build waits for it. Reads [{from,to}] as JSON from standard input.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import sharp from 'sharp'

const settings = {quality:86,alphaQuality:90,smartSubsample:true,effort:4}
const cache = path.resolve(import.meta.dirname,'../node_modules/.cache/sofa-pop')
fs.mkdirSync(cache,{recursive:true})
await Promise.all(JSON.parse(fs.readFileSync(0,'utf8')).map(async ({from,to}) => {
  const png = fs.readFileSync(from)
  const kept = path.join(cache,createHash('sha256').update(JSON.stringify([settings,sharp.versions])).update(png).digest('hex')+'.webp')
  if (!fs.existsSync(kept)) {
    const part = kept+'.'+process.pid
    fs.writeFileSync(part,await sharp(png).webp(settings).toBuffer())
    fs.renameSync(part,kept)
  }
  fs.copyFileSync(kept,to)
}))
