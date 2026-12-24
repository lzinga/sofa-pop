import { spriteUrl } from './spriteUpdates'
import { sheetColumns, type LobbyGame } from './game'

export function portrait(game: LobbyGame, i: number) {
  const cols = sheetColumns(game.cast.length)
  const rows = Math.ceil(game.cast.length/cols)
  const art = document.createElement('div')
  art.className = 'portrait'
  art.dataset.cast = game.id
  art.style.backgroundImage = 'url("'+spriteUrl(game.id)+'")'
  art.style.backgroundSize = cols*100+'% '+rows*100+'%'
  art.style.backgroundPosition = (i%cols)*100/Math.max(1,cols-1)+'% '+
    Math.floor(i/cols)*100/Math.max(1,rows-1)+'%'
  return art
}
