import { spriteUrl, onSpriteUpdate } from '../core/spriteUpdates'
import { feedbackEvent } from '../core/feedback'
import { feedback } from './sound'
import Phaser from 'phaser'
import { W, H } from '../core/PartyScene'
import { Home, Shelf } from './menu'
import { PackLoader, type Destination } from '../core/PackLoader'
import { shelf } from './catalog'
import { titles } from './scenes'
import room from './art/room/layout.json'
import { castSheet } from '../core/game'
import { useExtras } from '../core/extras'
import { extras } from './extras'

useExtras(extras)

const routes:Record<string,Destination> = {
  home: { label:'Sofa Pop!',files:[
    {type:'atlas',key:'home',textureURL:'src/art/room.png',atlasURL:'src/art/room.json',
      frames:Object.keys(room.frames)},
    {type:'image',key:'sofa:room',url:'src/art/room/backdrop.webp'}
  ] },
  shelf: { label:'game shelf', fallback:'home',
    files:shelf.map(({id}) => ({type:'image',key:id,url:'games/'+id+'/art/cover.png'})) }
}
for (const {game,assets} of titles) {
  routes[game.id] = {label:game.title,files:assets.title.files,fallback:'shelf'}
  routes[game.id+'-lobby'] = {
    label:game.title+' lobby',fallback:game.id,
    files:assets.lobby.files.map(file => file.key===castSheet(game.id)
      ? {...file,textureURL:spriteUrl(game.id),atlasURL:spriteUrl(game.id,'json'),frames:game.cast.map(actor => actor.id)} : file)
  }
}

async function start() {
  await Promise.allSettled([document.fonts.load('36px Lilita'),document.fonts.load('30px Nunito')])
  const tv = new Phaser.Game({
    parent: 'stage', type: Phaser.AUTO, backgroundColor: '#21142d',
    width: W, height: H, scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    callbacks: { preBoot: game => { game.events.on(feedbackEvent, feedback) } },
    audio: { noAudio: true }, input: { gamepad: true },
    scene: [new PackLoader(routes), Home, Shelf, ...titles.flatMap(t => t.scenes)],
    fps: { target: 60 }, banner: false
  })
  onSpriteUpdate((id,image)=>{
    const key=castSheet(id)
    const pack=routes[id+'-lobby']?.files.find(f=>f.key===key)
    if(!pack) return
    pack.textureURL=image.src
    if(tv.textures.exists(key)) tv.textures.get(key).source[0].updateSource(image)
  })
}
void start()
