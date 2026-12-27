import { quickScenes } from '../../src/quickGame'
import { buttons, effects } from './audio/cues'
import { lobby, title } from './audio/music'
import { game } from './game'
import assets from './assets.json'

export const tv={game,assets,scenes:quickScenes(game,['#2f6fd0','#142a5c'],{title,lobby,buttons,effects})}
