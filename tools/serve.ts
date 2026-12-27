import path from 'node:path'
import { games } from '../src/catalog'
import { liveSprites } from './liveSprites'
import { localServer } from './lan'
import { preview } from './build'
import { liveScreens } from './screens'

export function makeHost(advertise = true) {
  const dist=preview(true)
  return localServer(dist,advertise,(app,server)=>{
    const root=path.resolve(__dirname,'..')
    liveSprites(app,server,root,dist,games)
    liveScreens(app,server,root,dist,games.map(game=>game.id))
  })
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3218
  const server = makeHost()
  server.on('error', () => {
    console.error('Could not open the game. Check whether port '+port+' is already in use, or set PORT to another one.')
    process.exit(1)
  })
  server.listen(port, () => {
    console.log('Sofa Pop!  Open http://localhost:'+port+' on this computer. Press Ctrl+C to stop.')
  })
  process.once('SIGINT', () => process.exit(0))
  process.once('SIGTERM', () => process.exit(0))
}
