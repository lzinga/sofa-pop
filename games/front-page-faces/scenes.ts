import { gamePages } from '../../src/quickGame'
import { buttons } from './audio/buttons'
import { effects } from './audio/round'
import { lobby, title } from './audio/music'
import { game } from './game'
import { press } from './Press'

export const tv=gamePages(game,{colors:['#eb5088','#6e1554'],title:press,sound:{title,lobby,buttons,effects}})
