import { useBackdrops } from '../core/backdrop'
import { useExtras } from '../core/extras'
import { menu } from '../core/menu/menu'
import { backdrops } from './backdrops'
import { extras } from './extras'
import { home } from './menu/Home'
import { shelfPage } from './menu/Shelf'
import { feedback } from './sound'
import { titles } from './scenes'

useExtras(extras)
useBackdrops(backdrops)
// The text would be measured with the wrong letters without them.
void Promise.allSettled([document.fonts.load('36px Lilita'),document.fonts.load('30px Nunito')])
  .then(() => menu.start(document.getElementById('stage')!,[home,shelfPage,...titles.flat()],feedback))
