import {createHash} from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type {Express,Response} from 'express'
import type {Server} from 'node:http'
import {castSheet,type LobbyGame} from '../core/game'
import {castAtlas,spriteDirectory} from './atlas'
import {toWebp} from './webp'

// Changes to the roster require a new build. A saved portrait replaces just the picture, even during a round.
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
    const target=path.join(dist,key+'.webp')
    let timer:NodeJS.Timeout|undefined
    function refresh(){
      try {
        let png=Buffer.alloc(0)
        castAtlas(root,key,game,(_,data)=>{png=Buffer.from(data)})
        fs.writeFileSync(target+'.png',png)
        toWebp([{from:target+'.png',to:target+'.next'}])
        fs.rmSync(target+'.png')
        const version=createHash('sha256').update(fs.readFileSync(target+'.next')).digest('hex').slice(0,16)
        const event='data: '+JSON.stringify({id:game.id,version})+'\n\n'
        if(latest.get(game.id)===event)return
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
