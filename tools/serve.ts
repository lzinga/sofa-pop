import path from 'node:path'
import { games } from '../src/catalog'
import { liveSprites } from './liveSprites'
import { localServer } from './lan'
import { preview } from './build'

export function makeHost(advertise = true) {
  const dist=preview(true)
  return localServer(dist,advertise,(app,server)=>liveSprites(app,server,path.resolve(__dirname,'..'),dist,games))
}

if (require.main === module) {
  const server = makeHost()
  server.on('error', () => {
    console.error('Could not open the Phaser preview. Check whether port 3218 is already in use.')
    process.exit(1)
  })
  server.listen(3218, () => {
    console.log('Sofa Pop!  Open http://localhost:3218 on this computer. Press Ctrl+C to stop.')
  })
  process.once('SIGINT', () => process.exit(0))
  process.once('SIGTERM', () => process.exit(0))
}
