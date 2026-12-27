import { games } from '../src/catalog'
import { playthrough } from './playthrough'

// Every game that lists its own steps passes these. Nothing here may name a game.
for(const game of games) if(game.play) playthrough(game)
