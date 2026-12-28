import { Notebook } from './Notebook'
import { gamePages } from '../../src/quickGame'
import { buttons, effects } from './audio/cues'
import { lobby, title } from './audio/music'
import { game } from './game'

export const tv=gamePages(game,{title:{files:[],view:Notebook},colors:['#2f6fd0','#142a5c'],sound:{title,lobby,buttons,effects}})
