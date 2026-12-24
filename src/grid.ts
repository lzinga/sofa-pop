import { games } from './catalog'
import { portrait } from '../core/portrait'

const id = new URLSearchParams(location.search).get('game')
const game = games.find(g => g.id === id) ?? games[0]
document.title = game.title+' • Cast'
document.documentElement.style.setProperty('--accent', game.accent)
document.getElementById('castTitle')!.textContent = game.title+'   •   '+game.cast.length+' characters'
const grid = document.querySelector('main')!
game.cast.forEach((actor,i)=>{
  const card = document.createElement('figure')
  const caption = document.createElement('figcaption')
  caption.textContent = actor.name
  card.append(portrait(game,i),caption)
  grid.append(card)
})
