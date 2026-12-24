import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'
import { sheetColumns, type LobbyGame } from '../core/game'

type Rect = [x: number, y: number, width: number, height: number]
type Layout = { width: number; height: number; frames: Record<string, Rect>; slots?: Record<string,Rect>; slotTile?: Rect }
type Emit = (file: string, data: Uint8Array) => void

function validateRect(rect: Rect, width: number, height: number, name: string) {
  if (!Array.isArray(rect) || rect.length !== 4 || !rect.every(Number.isSafeInteger))
    throw Error('Expected four integer coordinates for '+name)
  const [x,y,w,h] = rect
  if (x<0 || y<0 || w<1 || h<1 || x+w>width || y+h>height)
    throw Error('Out-of-bounds atlas rectangle for '+name)
}

/** Build Phaser JSON Hash atlases from individually replaceable source PNGs. */
function pack(dir: string, output: string, layout: Layout, emit: Emit) {
  const { width, height } = layout
  if (![width,height].every(n => Number.isSafeInteger(n) && n>0 && n<=8192))
    throw Error('Invalid atlas dimensions for '+output)
  for (const key of Object.keys(layout.slots ?? {})) {
    if (Object.hasOwn(layout.frames,key)) throw Error('Duplicate slot and sprite name: '+key)
  }
  const sheet = new PNG({width,height})
  sheet.data.fill(0)
  const frames: Record<string,unknown> = {}
  const used: Rect[] = []
  for (const [name,rect] of Object.entries({...layout.frames,...layout.slots})) {
    if (!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(name)) throw Error('Invalid frame name: '+name)
    validateRect(rect,width,height,output+'/'+name)
    const [x,y,w,h] = rect
    const file = path.join(dir,name+'.png')
    const sprite = Object.hasOwn(layout.slots ?? {},name) ? null : PNG.sync.read(fs.readFileSync(file))
    if (sprite && (w !== sprite.width || h !== sprite.height)) throw Error(file+' must be '+w+' by '+h)
    if (used.some(([a,b,c,d]) => x<a+c && x+w>a && y<b+d && y+h>b))
      throw Error('Invalid atlas placement for '+file)
    used.push(rect)
    if (sprite) PNG.bitblt(sprite,sheet,0,0,w,h,x,y)
    frames[name] = {
      frame: {x,y,w,h}, rotated: false, trimmed: false,
      spriteSourceSize: {x:0,y:0,w,h}, sourceSize: {w,h},
    }
  }
  // Fill panel openings at build time so the whole atlas also works as a single background.
  if (layout.slotTile) {
    const [sx,sy,sw,sh] = layout.slotTile
    validateRect(layout.slotTile,width,height,output+' slot tile')
    for (const [x,y,w,h] of Object.values(layout.slots ?? {})) {
      for (let u=x;u<x+w;u+=sw) for (let v=y;v<y+h;v+=sh)
        PNG.bitblt(sheet,sheet,sx,sy,Math.min(sw,x+w-u),Math.min(sh,y+h-v),u,v)
    }
  }
  emit(output+'.png',PNG.sync.write(sheet))
  emit(output+'.json',Buffer.from(JSON.stringify({frames,meta:{
    image:path.basename(output)+'.png',size:{w:width,h:height},scale:'1'
  }})))
  return Object.keys(frames)
}

export function menuAtlas(root: string, name: string, emit: Emit) {
  const dir = path.join(root,name)
  const layout: Layout = JSON.parse(fs.readFileSync(path.join(dir,'layout.json'),'utf8'))
  return pack(dir,name,layout,emit)
}

export function spriteDirectory(root:string,game:LobbyGame) {
  const folder=game.spriteFolder ?? 'cast'
  if (!/^[a-z][a-z0-9-]*$/.test(folder)) throw Error('Invalid sprite folder for '+game.id)
  return path.join(root,'games',game.id,'art',folder)
}

export function castAtlas(root: string, name: string, game: LobbyGame, emit: Emit) {
  const source = spriteDirectory(root,game)
  const files = fs.readdirSync(source).filter(f=>/\.png$/i.test(f))
  for (const file of files) if(!game.cast.some(actor=>actor.id+'.png'===file))
    throw Error('Unlisted portrait in '+source+': '+file)
  const ids = game.cast.map(actor => actor.id)
  if (!ids.length || ids.some(id => !/^[a-z][a-z0-9-]*$/.test(id)) || new Set(ids).size !== ids.length)
    throw Error('Check character IDs for '+game.id)
  const cols = sheetColumns(game.cast.length)
  const rows = Math.ceil(game.cast.length/cols)
  const frames: Record<string,Rect> = {}
  const firstFile=path.join(source,game.cast[0].id+'.png')
  const first=fs.readFileSync(firstFile)
  if(first.length<24 || first.toString('ascii',1,4)!=='PNG')throw Error('Incomplete PNG: '+firstFile)
  const side = first.readUInt32BE(16)
  for (const [i,{id}] of game.cast.entries()) {
    frames[id] = [(i%cols)*side,Math.floor(i/cols)*side,side,side]
  }
  return pack(source,name,{width:cols*side,height:rows*side,frames},emit)
}
