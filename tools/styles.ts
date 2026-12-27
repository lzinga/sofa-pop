import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { compile, compileString, type Importer } from 'sass'

/** round is the TV during a round, menu the TV before it, backdrop the scene behind both. */
export type Sheet='round'|'phone'|'menu'|'backdrop'
export const sheets:Sheet[]=['round','phone','menu','backdrop']
/** What each screen's styles sit inside. */
const panels:Record<Sheet,string>={round:'#partyRound',phone:'#round',menu:'#menu .page',backdrop:'.backdrop'}

/** round.scss first, then the files in round/ by name. */
function parts(dir:string,sheet:Sheet) {
  const folder=path.join(dir,sheet), extra=fs.existsSync(folder)?fs.readdirSync(folder).sort():[]
  for(const file of extra) if(!file.endsWith('.scss')) throw Error('Rename '+path.basename(dir)+'/'+sheet+'/'+file+' to end in .scss.')
  const main=fs.existsSync(path.join(dir,sheet+'.scss'))?[sheet+'.scss']:[]
  return [...main,...extra.map(file=>sheet+'/'+file)]
}

/** One game's styles for the TV or the phones, limited to that game. */
function gameStyles(root:string,sheet:Sheet,id:string) {
  const dir=path.join(root,'games',id), old=path.join(dir,sheet+'.css'), files=parts(dir,sheet)
  if(fs.existsSync(old)) {
    if(files.length) throw Error('games/'+id+' has both '+sheet+'.css and '+files[0]+'. Keep one.')
    return fs.readFileSync(old,'utf8')
  }
  const theme=path.join(dir,'theme.scss'), kit=path.join(root,'src/kit.scss')
  const importer:Importer={
    canonicalize:name=>name==='kit'?pathToFileURL(kit):name==='theme'?pathToFileURL(theme):null,
    // On the first line, so line numbers in errors stay right.
    load:url=>({syntax:'scss',contents:(url.pathname.endsWith('/theme.scss')?"@use 'kit' as *;":'')+fs.readFileSync(url,'utf8')})
  }
  const before="@use 'kit' as *;"+(fs.existsSync(theme)?"@use 'theme' as *;":'')+panels[sheet]+'[data-game='+id+']{'
  return files.map(file=>{
    const from=path.join(dir,file)
    return compileString(before+fs.readFileSync(from,'utf8')+'\n}',{url:pathToFileURL(from),importer,importers:[importer],charset:false}).css
  }).join('\n')
}

/** Every class a sheet styles. */
const classes=(css:string)=>new Set([...css.replace(/url\(.*?\)|"[^"]*"/g,'').matchAll(/\.(-?[a-z_][\w-]*)/gi)].map(m=>m[1]))

/** The shared sheet, then each game's own. */
export function styles(root:string,sheet:Sheet,ids:string[]) {
  const shared=path.join(root,'src',sheet+'.scss')
  // The scene of a game also stands behind the menus, whose styles would reach into it.
  const menu=sheet==='backdrop' && fs.existsSync(path.join(root,'src/menu.scss'))?compile(path.join(root,'src/menu.scss'),{charset:false}).css:''
  const all=[fs.existsSync(shared)?compile(shared,{charset:false}).css:fs.readFileSync(path.join(root,'src',sheet+'.css'),'utf8')], owners=new Map<string,string>()
  const own=new Set(['backdrop','motion'])
  for(const id of ids) {
    const css=gameStyles(root,sheet,id)
    if(menu) {
      const taken=classes(menu+gameStyles(root,'menu',id))
      const clash=[...classes(css)].filter(name=>!own.has(name) && taken.has(name))
      if(clash.length) throw Error('Rename in games/'+id+'/backdrop.scss, because the menus use the same class: '+clash.join(', '))
    }
    // Browsers share animation names between all games.
    for(const name of new Set([...css.matchAll(/@keyframes\s+([\w-]+)/g)].map(m=>m[1]))) {
      if(owners.has(name)) throw Error('Rename the animation '+name+'. Both '+owners.get(name)+' and '+id+' use it.')
      owners.set(name,id)
    }
    all.push(css)
  }
  return all.join('\n')
}
