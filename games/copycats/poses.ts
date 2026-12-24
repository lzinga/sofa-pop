import type { Pose } from '../../core/PlayerGrid'

export const poses: Record<string,Pose> = {
  pounce: {y:-105,scaleX:.7,scaleY:1.2}, twirl: {angle:-235}, dash: {x:-113,angle:-17},
  peek: {y:36,angle:-15}, float: {y:-104,angle:12}, squash: {scaleX:1.3,scaleY:.36},
  flip: {scaleX:-1}, leap: {y:-122,angle:33}, skid: {x:82,angle:34}, tumble: {x:-64,angle:-222},
  spring: {scaleX:.42,scaleY:1.44}, hop: {y:-73}, swing: {angle:79}, spin: {angle:340},
  sideEye: {x:17,angle:19}, gasp: {scaleX:1.22,scaleY:1.22,y:-35}, cheer: {y:-62,angle:-13}
}
