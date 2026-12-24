import { quickScenes } from '../../src/quickGame'
import { game } from './game'
import assets from './assets.json'

export const tv={game,assets,scenes:quickScenes(game,["#eb5088","#6e1554"],'React to the headline with a photo or a funny face. The TV shows your choice to the room. Vote for the best front page.')}
