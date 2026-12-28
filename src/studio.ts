import { Mixer, soundKey, voiceFor, joinLevel, type Voice } from '../core/audio'
import { games } from './catalog'
import { tracks, previews } from './tracks'
import { buttons } from './audio/buttons'
import { effects } from './audio/round'
import type { Feedback, RoundEffect } from '../core/feedback'
import { portrait } from '../core/portrait'
import { library } from './studioLibrary'

const player = new Mixer()
const get = (id: string) => document.getElementById(id)!
const input = (id: string) => get(id) as HTMLInputElement
const status = (text: string) => { get('result').textContent = text }
const gamePicker = get('game') as HTMLSelectElement
const kind = get('kind') as HTMLSelectElement
let game = games[0], actor = game.cast[0]
let clip: string | undefined
let fileVersion = 0
function studioVolume() {
  const level = Number(input('volume').value)
  get('volumeValue').textContent = level+'%'
  player.mix(level === 0,level/100)
}
input('volume').oninput = studioVolume
studioVolume()
addEventListener('pagehide', () => {
  player.cancelJoins()
  player.stop()
  select('tracks')
})
function select(id: string, chosen?: HTMLElement) {
  for (const b of get(id).children) b.setAttribute('aria-pressed',String(b === chosen))
}
for (const track of tracks) {
  const button = document.createElement('button')
  button.textContent = track.name
  button.onclick = () => {
    select('tracks',button)
    void player.play(track).catch(() => status('Unable to play this track.'))
  }
  get('tracks').append(button)
}
get('stop').onclick = () => { player.stop(); select('tracks') }
const stopLibrary=library(()=>{
  player.cancelJoins()
  player.stop()
  select('tracks')
})
for(const id of ['tracks','buttons','moments','preview'])get(id).addEventListener('click',stopLibrary,true)

const theme=get('theme') as HTMLSelectElement
for(const g of games) if(previews[g.id]) theme.add(new Option(g.title,g.id))
for(const key of Object.keys(buttons) as Feedback[]){
  const button=document.createElement('button')
  button.textContent=key[0].toUpperCase()+key.slice(1)
  button.onclick=()=>void player.cue(previews[theme.value]?.buttons?.[key] ?? buttons[key],false)
    .catch(()=>status('Unable to play this sound.'))
  get('buttons').append(button)
}
const moments:Partial<Record<RoundEffect,string>> = {start:'Round start',sent:'Answer in',allIn:'Everyone’s in',reveal:'Reveal',
  tick:'10–6 seconds',hurry:'5–4 seconds',doubleTick:'Last 3 seconds',timeout:'Time’s up',extended:'+15 seconds',
  voted:'Vote in',caught:'Caught!',escaped:'Got away!',win:'Winner',tie:'Tie',final:'Final scores'}
for (const event of Object.keys(moments) as RoundEffect[]) {
  const button = document.createElement('button')
  button.dataset.effect = event
  button.textContent = moments[event]!
  button.onclick = () => void player.cue(previews[theme.value]?.effects?.[event] ?? effects[event],false).catch(() => status('Unable to play this sound.'))
  get('moments').append(button)
}

function showVoice() {
  fileVersion++
  player.cancelJoins()
  const voice = voiceFor(game,actor)
  kind.value = voice.kind
  input('pitch').value = String(voice.pitch)
  get('semitones').textContent = String(voice.pitch)
  input('file').value = ''
  clip = voice.clip
  get('upload').hidden = kind.value !== 'clip'
  status('')
}

function pickGame() {
  game = games[gamePicker.selectedIndex]
  ;(get('grid') as HTMLAnchorElement).href='grid.html?game='+game.id
  get('actors').replaceChildren(...game.cast.map((c,i) => {
    const button = document.createElement('button')
    button.textContent = c.name
    button.prepend(portrait(game,i))
    button.onclick = () => { actor = c; select('actors',button); showVoice() }
    return button
  }))
  get('actors').querySelector('button')?.click()
}

games.forEach(game => gamePicker.add(new Option(game.title,game.id)))
gamePicker.onchange = pickGame
pickGame()
input('level').value = String(100*joinLevel())
input('level').oninput = () => {
  try { localStorage.setItem('sofa.join.level',String(Number(input('level').value)/100)) }
  catch { status('This browser cannot store volume changes.') }
}
input('pitch').oninput = () => { get('semitones').textContent = input('pitch').value }
kind.onchange = () => {
  get('upload').hidden = kind.value !== 'clip'
  status('')
  player.cancelJoins()
}
input('file').onchange = () => {
  const version = ++fileVersion
  const file = input('file').files?.[0]
  clip = undefined
  if (!file?.type.startsWith('audio/') || file.size > 500000) return status('Choose an audio file under 500 KB.')
  status('Checking audio…')
  const failed = () => {
    if (fileVersion === version && kind.value === 'clip') status('Cannot read this clip. Try another WAV or MP3.')
  }
  const reader = new FileReader()
  reader.onerror = failed
  reader.onload = async () => {
    const url = String(reader.result)
    try {
      await player.validateClip(url)
      if (fileVersion !== version) return
      clip = url
      if (kind.value === 'clip') status('Clip ready to preview.')
    } catch { failed() }
  }
  reader.readAsDataURL(file)
}
function draft(): Voice {
  return {kind:kind.value as Voice['kind'], pitch:Number(input('pitch').value), clip:kind.value==='clip' ? clip : undefined}
}
get('preview').onclick = () => {
  player.cancelJoins()
  if (kind.value==='clip' && !clip) return status('Choose an audio file first.')
  if (kind.value==='silent' || !joinLevel() || !Number(input('volume').value)) return status('Preview is muted.')
  status('')
  void player.join(game,actor,draft()).catch(() => status('This audio could not play.'))
}
get('save').onclick = () => {
  if (kind.value==='clip' && !clip) return status('Choose an audio file first.')
  try {
    localStorage.setItem(soundKey(game,actor),JSON.stringify(draft()))
    status('Saved for '+actor.name+' on this device.')
  } catch { status('This browser could not save the sound.') }
}
get('reset').onclick = () => {
  try { localStorage.removeItem(soundKey(game,actor)); showVoice() }
  catch { status('This browser could not reset the sound.') }
}
