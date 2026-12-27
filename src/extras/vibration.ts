import type { Extra, Options, PhoneMoment } from '../../core/extras'

/** Milliseconds of buzz, pause, buzz. A game can change one in game.json: "extras":{"vibration":{"win":[300],"sent":false}}. */
export const patterns:Record<PhoneMoment,number[]>={
  join:[25],
  question:[40,60,40],
  hurry:[90,70,90],
  sent:[25],
  refused:[60,40,60],
  result:[50],
  win:[60,50,60,50,180]
}
export function buzz(moment:PhoneMoment,options:Options,vibrate:(pattern:number[])=>boolean) {
  const pattern=options[moment] ?? patterns[moment]
  if(Array.isArray(pattern)) vibrate(pattern)
}

/** Android phones. Safari and every other browser on an iPhone do not let a page vibrate. */
export const extra:Extra={
  label:'Vibration',
  available:()=>'vibrate' in navigator && matchMedia('(pointer: coarse)').matches,
  phone:(moment,{options})=>buzz(moment,options,pattern=>navigator.vibrate(pattern))
}
