import {createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type {Express,Response} from 'express'
import type {Server} from 'node:http'
import {castSheet,type LobbyGame} from '../core/game'
import {castAtlas,spriteDirectory} from './atlas'

// Changes to roster order or frame sizes require a new build. A saved portrait
// with unchanged dimensions can replace just the texture, even during a round.
export function liveSprites(app:Express,server:Server,root:string,dist:string,games:LobbyGame[]){
  const clients=new Set<Response>()
  const latest=new Map<string,string>()
  app.get('/sprite-updates',(req,res)=>{
    res.set({'Content-Type':'text/event-stream','Cache-Control':'no-store'})
    res.write(': ready\n\n')
    for(const event of latest.values())res.write(event)
    clients.add(res)
    res.on('close',()=>clients.delete(res))
  })
  for(const game of games){
    const key=castSheet(game.id)
    const target=path.join(dist,key+'.png')
    const layout=fs.readFileSync(path.join(dist,key+'.json'))
    let timer:NodeJS.Timeout|undefined
    function refresh(){
      try {
        const files=new Map<string,Buffer>()
        castAtlas(root,key,game,(file,data)=>files.set(file,Buffer.from(data)))
        const png=files.get(key+'.png')!
        if(!layout.equals(files.get(key+'.json')!))throw Error('Restart after changing frame sizes.')
        const version=createHash('sha256').update(png).update(layout).digest('hex').slice(0,16)
        const event='data: '+JSON.stringify({id:game.id,version})+'\n\n'
        if(latest.get(game.id)===event)return
        fs.writeFileSync(target+'.next',png)
        fs.renameSync(target+'.next',target)
        latest.set(game.id,event)
        for(const client of clients)client.write(event)
        console.log('Updated '+game.title+' portraits.')
      }catch(error){
        console.warn('Keeping previous '+game.title+' portraits.',error instanceof Error?error.message:error)
      }
    }
    const watcher=fs.watch(spriteDirectory(root,game),(_,file)=>{
      if(file && !file.toLowerCase().endsWith('.png'))return
      clearTimeout(timer)
      timer=setTimeout(refresh,240)
    })
    watcher.on('error',error=>console.warn('Restart to resume portrait updates.',error.message))
    server.once('close',()=>{watcher.close();clearTimeout(timer)})
  }
}
