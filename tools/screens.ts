import fs from 'node:fs'
import path from 'node:path'
import type { Server } from 'node:http'
import { build, buildSync, type BuildOptions } from 'esbuild'
import type { Express, Response } from 'express'
import { compile } from 'sass'
import { styles } from './styles'

const pages={page:'screens/page.ts',tv:'screens/tv.ts',phone:'screens/phone.ts',shelf:'shelf/compare.ts','shelf-new':'shelf/page.tsx'}
const shelfStyles=(root:string)=>compile(path.join(root,'src/shelf/shelf.scss')).css
const options=(root:string,dist:string)=>({
  absWorkingDir:root,entryPoints:Object.entries(pages).map(([page,file])=>({in:path.join(root,'src',file),out:'screens-'+page})),
  outdir:path.join(dist,'bundles'),bundle:true,sourcemap:'inline',logLevel:'silent',
  define:{__CAST_VERSIONS__:'{}',__LIVE_SPRITES__:'false'},alias:{tone:'tone/build/esm/index.js'},target:'es2022',format:'iife'
}) satisfies BuildOptions

/** The page that opens any screen of a game made from steps. See src/screens/. */
export function buildScreens(root:string,dist:string) {
  buildSync(options(root,dist))
  const page=(name:string)=>fs.readFileSync(path.join(root,name),'utf8')
  const write=(name:string,html:string)=>fs.writeFileSync(path.join(dist,name),html)
  write('screens.html',page('screens.html'))
  // A trial of the shelf without Phaser, beside today's.
  for(const name of ['screens-shelf.html','screens-shelf-new.html']) write(name,page(name))
  write('shelf.css',shelfStyles(root))
  // The same markup and styles as the real TV and phones, with another script.
  write('screens-tv.html',page('index.html').replace('bundles/tv.js','bundles/screens-tv.js'))
  write('screens-phone.html',page('phone.html').replace('bundles/phone.js','bundles/screens-phone.js'))
}

/** Saved styles reach the open page at once. Saved code rebuilds it. Rooms that are playing are left alone. */
export function liveScreens(app:Express,server:Server,root:string,dist:string,ids:string[]) {
  const clients=new Set<Response>()
  let timer:NodeJS.Timeout | undefined, busy=false, again=false, code=false, look=false, error=''
  const tell=(news:object)=>{ for(const client of clients) client.write('data: '+JSON.stringify(news)+'\n\n') }
  app.get('/screens-updates',(_req,res)=>{
    res.set({'Content-Type':'text/event-stream','Cache-Control':'no-store'})
    res.write(': ready\n\n')
    if(error) res.write('data: '+JSON.stringify({error})+'\n\n')
    clients.add(res)
    res.on('close',()=>clients.delete(res))
    // Something was saved while nobody had the page open.
    if(code) void update()
  })
  async function update() {
    // Saved during a build, so that build may have missed it.
    if(busy){ again=true; return }
    busy=true
    const news:{styles?:true; code?:true}={}
    try {
      if(look){
        for(const sheet of ['round','phone'] as const){
          const file=path.join(dist,sheet+'.css')
          fs.writeFileSync(file+'.next',styles(root,sheet,ids))
          fs.renameSync(file+'.next',file)
        }
        fs.writeFileSync(path.join(dist,'shelf.css'),shelfStyles(root))
        look=false
        news.styles=true
      }
      if(code && clients.size){
        code=false
        try { await build(options(root,dist)) }
        catch(e) { code=true; throw e }
        news.code=true
      }
      error=''
      if(news.styles || news.code) tell(news)
    } catch(e) {
      error=e instanceof Error?e.message:String(e)
      console.warn(error)
      tell({error})
    } finally { busy=false }
    if(again){ again=false; await update() }
  }
  const watchers=['src','core','games'].map(dir=>fs.watch(path.join(root,dir),{recursive:true},(_,file)=>{
    if(!file) return
    if(/\.s?css$/.test(file)) look=true
    else if(/\.(tsx?|json)$/.test(file)) code=true
    else return
    clearTimeout(timer)
    timer=setTimeout(update,120)
  }))
  for(const watcher of watchers) watcher.on('error',e=>console.warn('Restart to resume updates of the screens page.',e.message))
  server.once('close',()=>{ clearTimeout(timer); watchers.forEach(w=>w.close()) })
}
