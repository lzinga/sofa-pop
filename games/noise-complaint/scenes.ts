import { quickScenes } from '../../src/quickGame'
import { buttons } from './audio/buttons'
import { effects } from './audio/round'
import { lobby, title } from './audio/music'
import { game } from './game'
import assets from './assets.json'

export const tv={game,assets,scenes:quickScenes(game,["#7943af","#281449"],{title,lobby,buttons,effects})}
