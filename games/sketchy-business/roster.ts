import type { Roster } from '../../tools/rosters'

const paint=[0xffc928,0xff5b4d,0xff9ec4,0x4a5bd8,0x35c987,0x9a63e8,0x28bfe0,0xff8f3a]
type Point=[number,number]

/** Art supplies with faces, arms and very little shame. */
export const roster:Roster={
  frequency:174.61,
  decay:14,
  tone:(phase,age,rand)=>.8*Math.sin(phase)+.3*Math.sin(phase*4)*Math.exp(-30*age)+.12*(rand()-.5)*Math.exp(-50*age),
  draw(i,{ink,cream,oval,line,sticker,eye}) {
    const color=paint[i]
    const box=(x0:number,y0:number,x1:number,y1:number):Point[]=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
    for(const side of [-1,1]) {
      const up=(i+(side>0?1:0))%2===0
      line([[75+side*28,88],[75+side*50,up?70:104],[75+side*56,up?52:112]],4,ink)
      oval(75+side*56,up?50:114,8,8,cream,3)
      line([[75+side*14,122],[75+side*16,138]],5,ink)
      oval(75+side*21,140,13,7,ink)
    }
    switch(i) {
      case 0: // pencil
        sticker([[44,46],[75,6],[106,46]],cream)
        sticker([[65,19],[75,6],[85,19]],ink)
        sticker(box(44,46,106,112),color)
        sticker(box(44,112,106,126),0xff8fa3)
        break
      case 1: // crayon
        sticker([[60,8],[90,8],[98,34],[52,34]],color)
        sticker(box(42,34,108,126),color)
        sticker(box(42,42,108,50),ink)
        sticker(box(42,110,108,118),ink)
        break
      case 2: // eraser
        sticker([[36,40],[104,30],[116,44],[116,116],[46,126],[36,114]],color)
        sticker([[36,96],[116,86],[116,116],[46,126],[36,114]],0x5aa9ff)
        break
      case 3: // ink bottle
        sticker(box(58,8,92,28),ink)
        sticker(box(52,26,98,38),cream)
        sticker([[52,38],[98,38],[116,56],[116,126],[34,126],[34,56]],color)
        break
      case 4: // paint splat
        for(const [x,y,r] of [[38,46,14],[75,24,17],[114,44,13],[122,82,12],[29,86,13],[52,118,15],[98,118,16]]) oval(x,y,r,r,color,3)
        oval(75,76,44,44,color,3)
        for(const [x,y,r] of [[38,46,14],[75,24,17],[114,44,13],[122,82,12],[29,86,13],[52,118,15],[98,118,16]]) oval(x,y,r,r,color)
        break
      case 5: // fountain pen
        sticker(box(46,8,104,96),color)
        sticker(box(46,24,104,32),cream)
        sticker([[50,96],[100,96],[84,126],[66,126]],0xd9dce8)
        break
      case 6: // tape roll
        oval(75,74,52,52,color,3)
        sticker([[96,118],[134,126],[128,140],[88,126]],color)
        oval(75,74,40,40,cream,2)
        break
      default: // brush
        sticker([[52,44],[50,24],[68,14],[78,2],[88,16],[100,26],[98,44]],color)
        sticker(box(48,44,102,60),0xd9dce8)
        sticker([[48,60],[102,60],[96,126],[54,126]],0xe0a566)
    }
    if(i===2 || i===5) {
      eye(58,12)
      line([[84,68],[92,63],[101,68]],3.5,ink)
    } else { eye(58,12+i%3); eye(93,14-i%2) }
    if(i%3===0) {
      oval(75,96,14,10,ink)
      oval(75,101,8,4,0xff6d8a)
    } else if(i%3===1) line([[60,93],[70,100],[82,100],[92,92]],3.5,ink)
    else {
      sticker([[56,90],[94,90],[86,102],[64,102]],cream)
      line([[75,90],[75,102]],1.5,ink)
    }
  }
}
