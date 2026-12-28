import { gamePages } from '../../src/quickGame'
import { buttons } from './audio/buttons'
import { effects } from './audio/round'
import { lobby, title } from './audio/music'
import { game } from './game'
import { apartments } from './Apartments'

export const tv=gamePages(game,{colors:['#7943af','#281449'],title:apartments,sound:{title,lobby,buttons,effects}})
