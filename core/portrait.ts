import { spriteUrl } from './spriteUpdates'
import { sheetColumns, type LobbyGame } from './game'

/** Shows one character of the sheet that all of them share. */
export function portraitStyle(game: LobbyGame, i: number) {
  const cols = sheetColumns(game.cast.length)
  const rows = Math.ceil(game.cast.length/cols)
  return {
    backgroundImage: 'url("'+spriteUrl(game.id)+'")',
    backgroundSize: cols*100+'% '+rows*100+'%',
    backgroundPosition: (i%cols)*100/Math.max(1,cols-1)+'% '+Math.floor(i/cols)*100/Math.max(1,rows-1)+'%'
  }
}

export function portrait(game: LobbyGame, i: number) {
  const art = document.createElement('div')
  art.className = 'portrait'
  art.dataset.cast = game.id
  Object.assign(art.style,portraitStyle(game,i))
  return art
}
