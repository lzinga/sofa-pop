import { createHash } from 'node:crypto'
import { buildSync } from 'esbuild'
import fs from 'node:fs'
import path from 'node:path'
import { shelf, games } from '../src/catalog'
import { tracks } from '../src/tracks'
import { castSheet, gamePath } from '../core/game'
import { menuAtlas, castAtlas } from './atlas'
import { buildScreens } from './screens'
import { sheets, styles } from './styles'
import { toWebp } from './webp'

const root = path.resolve(__dirname, '..')

/** Assemble a static web root entirely from this project. */
export function build(dest: string, live=false) {
  const versions: Record<string,string> = {}
  const emitted = new Set<string>()
  function emit(file: string, data: Uint8Array) {
    const out = path.resolve(dest, file)
    if (!out.startsWith(dest + path.sep)) throw Error('Invalid output path')
    fs.mkdirSync(path.dirname(out), { recursive: true })
    fs.writeFileSync(out, data, { flag: 'wx' })
    emitted.add(file)
  }
  const copy = (from: string, file: string, to = file) => emit(to, fs.readFileSync(path.join(from, file)))
  emit('.nojekyll', Buffer.alloc(0))
  for (const file of ['CREDITS.txt','licenses/network.txt','licenses/tone.md'])
    copy(root,file)
  // Each game may add its own styles after the shared sheets.
  for (const sheet of sheets) emit(sheet+'.css',Buffer.from(styles(root,sheet,games.map(game => game.id))))
  const pictures = (folder:string) => {
    for (const file of fs.readdirSync(path.join(root,folder))) if (/\.(png|jpe?g|webp)$/i.test(file)) copy(root,folder+'/'+file)
  }
  pictures('src/art/room')
  for (const card of shelf) pictures(gamePath(card.id)+'/art')
  for (const game of games) {
    if (game.cast.length < game.maxPlayers || game.maxPlayers > 10 ||
        new Set(game.cast.map(actor => actor.name)).size !== game.cast.length)
      throw Error('Check roster for '+game.id)
    const base = gamePath(game.id)
    const menu = base+'/art/menu'
    const cast = castSheet(game.id)
    if (fs.existsSync(path.join(root,menu))) menuAtlas(root,menu,emit)
    castAtlas(root,cast,game,emit)
    for (const actor of game.cast) copy(root,base+'/audio/joins/'+actor.id+'.wav')
  }
  // Artists save PNG files. Phones and TVs get the same pictures as WebP, which loads much faster.
  const drawn = [...emitted].filter(file => /\.png$/i.test(file)).map(file => ({file,small:file.replace(/png$/i,'webp')}))
  for (const {file,small} of drawn) if (emitted.has(small)) throw Error('Keep only one of '+file+' and '+small)
  toWebp(drawn.map(({file,small}) => ({from:path.join(dest,file),to:path.join(dest,small)})))
  for (const {file,small} of drawn) {
    fs.rmSync(path.join(dest,file))
    emitted.delete(file)
    emitted.add(small)
  }
  for (const {id} of games)
    versions[id] = createHash('sha256').update(fs.readFileSync(path.join(dest,castSheet(id)+'.webp'))).digest('hex').slice(0,16)
  const audio = new Set(tracks.flatMap(track => track.instruments.flatMap(bank =>
    bank.notes.map(pitch => bank.path+'/'+pitch+'.mp3'))))
  for (const file of audio) copy(root,file)
  // Optional UI samples. Synthesized themes don't need an audio/ui directory.
  const studioClips:string[]=[]
  for (const folder of ['src',...games.map(game => gamePath(game.id))]) {
    const ui = folder+'/audio/ui'
    const dir = path.join(root,ui)
    if (!fs.existsSync(dir)) continue
    for (const file of fs.readdirSync(dir,{withFileTypes:true})) {
      if (file.isFile() && /\.(wav|mp3|ogg|m4a)$/i.test(file.name)) {
        copy(root,ui+'/'+file.name)
        if (live) studioClips.push(ui+'/'+file.name)
      }
    }
  }
  for (const [face, weight, name] of [['lilita-one','400','title'], ['nunito','800','body']]) {
    const dir = path.join(root, 'node_modules/@fontsource', face)
    copy(dir, 'files/' + face + '-latin-' + weight + '-normal.woff2', 'fonts/' + name + '.woff2')
    copy(dir, 'LICENSE', 'fonts/' + name + '-license.txt')
  }
  copy(root,'node_modules/@noble/hashes/LICENSE','hashes-license.txt')
  copy(root, 'node_modules/preact/LICENSE', 'preact-license.txt')
  const pages = ['tv','phone','grid']
  if (live) pages.push('studio','practice')
  for (const page of pages) {
    const entry = page === 'tv' ? path.join(root, 'src/main.ts') : path.join(root,'src',page+'.ts')
    const result = buildSync({
      define: {__CAST_VERSIONS__:JSON.stringify(versions),__LIVE_SPRITES__:JSON.stringify(live),
        'window.__LOCAL_TOOLS__':JSON.stringify(live),
        __STUDIO_CLIPS__:JSON.stringify(page==='studio'?studioClips:[])},
      absWorkingDir: root, entryPoints: [entry], bundle: true, minify: true, write: false,
      alias: { tone: 'tone/build/esm/index.js' }, target: 'es2020', format: 'iife',
      legalComments: 'eof', metafile: true, logOverride: { 'import-is-undefined': 'error' }
    })
    for (const module of Object.keys(result.metafile.inputs)) {
      if (shelf.some(card=>card.status==='coming-soon' && module.startsWith(gamePath(card.id)+'/') &&
          module!==gamePath(card.id)+'/game.json')) throw Error('Preview loaded executable content: '+module)
      if (module.startsWith('../') || (page === 'phone' && /node_modules\/tone\//.test(module)))
        throw Error('Unexpected dependency on ' + page + ': ' + module)
    }
    const bundle = 'bundles/'+page+'.js'
    const bytes = result.outputFiles[0].contents
    emit(bundle,bytes)
    // A misspelled picture would only show on the screen that needs it.
    for (const [file] of result.outputFiles[0].text.matchAll(/(?<=["'`])games\/[\w/-]+\.(png|jpe?g|webp)(?=["'`])/g))
      if (!emitted.has(file)) throw Error('There is no '+file+(file.endsWith('.png') ? '. Write .webp, because the build turns every PNG into one.' : ''))
    const html = page==='tv'?'index.html':page+'.html'
    const hash=createHash('sha256').update(bytes).digest('hex').slice(0,16)
    const policy = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self' https://0.peerjs.com wss://0.peerjs.com data: blob:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'"
    const privacy='<meta name="referrer" content="no-referrer">'+(live?'':'<meta http-equiv="Content-Security-Policy" content="'+policy+'">')
    emit(html,Buffer.from(fs.readFileSync(path.join(root,html),'utf8').replace('<head>','<head>'+privacy).replace(bundle,bundle+'?v='+hash)))
  }
  // A tool for making games. It never reaches the public site.
  if (live) buildScreens(root,dest)
}

export function preview(live=false) {
  const base = fs.realpathSync(root)
  const temp = fs.mkdtempSync(path.join(base, '.preview-'))
  const dispose = () => {
    if (fs.existsSync(temp) && fs.realpathSync(temp) === temp && path.dirname(temp) === base && path.basename(temp).startsWith('.preview-'))
      fs.rmSync(temp, { recursive: true, force: true })
  }
  process.once('exit', dispose)
  try {
    const site = path.join(temp,'dist')
    build(site,live)
    return site
  } catch (err) {
    dispose()
    throw err
  }
}

if (require.main === module) {
  if (process.argv[2] === '--export') {
    const target = process.argv[3]
    if (!target) throw Error('Choose a new output directory outside this project.')
    const parent = fs.realpathSync(path.dirname(path.resolve(target)))
    const dest = path.join(parent, path.basename(path.resolve(target)))
    const rel = path.relative(root,dest)
    if (!path.isAbsolute(rel) && !rel.startsWith('..'+path.sep)) throw Error('Choose a separate directory.')
    fs.mkdirSync(dest)
    build(dest)
    console.log('Static export ready at ' + dest)
  } else {
    const site = path.join(root,'dist')
    const marker = path.join(site,'.sofa-build')
    if (fs.existsSync(site)) {
      if (fs.lstatSync(site).isSymbolicLink() || !fs.existsSync(marker) ||
          fs.realpathSync(site) !== path.join(fs.realpathSync(root),'dist'))
        throw Error('Choose a clean dist directory before building.')
    }
    // A bad atlas or missing asset must not destroy the last working site.
    const ready = preview()
    fs.writeFileSync(path.join(ready,'.sofa-build'),'Sofa Pop! generated site')
    if (fs.existsSync(site)) fs.rmSync(site,{recursive:true})
    fs.renameSync(ready,site)
    console.log('Public TV, controller and cast grid ready in dist/.')
  }
}
