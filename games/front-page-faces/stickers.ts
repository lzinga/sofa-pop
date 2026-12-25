type Ink = CanvasRenderingContext2D
/** A sticker is drawn around its own centre in a box of w by h, on a picture 480 wide. */
export interface Stamp { id:string; label:string; w:number; h:number; at:[number,number]; draw:(c:Ink)=>void }
export interface Sticker { stamp:Stamp; x:number; y:number; scale:number; angle:number }

const ink = '#2b1726'
function shape(c:Ink,d:string,fill?:string,line = 6,color = ink) {
  const path = new Path2D(d)
  if (fill) { c.fillStyle = fill; c.fill(path) }
  if (line) { c.lineWidth = line; c.strokeStyle = color; c.stroke(path) }
}
function oval(c:Ink,x:number,y:number,rx:number,ry:number,fill:string,line = 6) {
  c.beginPath()
  c.ellipse(x,y,rx,ry,0,0,Math.PI*2)
  c.fillStyle = fill
  c.fill()
  if (line) { c.lineWidth = line; c.strokeStyle = ink; c.stroke() }
}

export const stamps:Stamp[] = [
  {id:'eyes',label:'Googly eyes',w:216,h:104,at:[240,215],draw(c){
    for (const [x,px,py] of [[-56,14,16],[56,-16,12]]) {
      oval(c,x,0,47,47,'#fff')
      oval(c,x+px,py,24,24,ink,0)
      oval(c,x+px+7,py-9,7,7,'#fff',0)
    }
  }},
  {id:'moustache',label:'Moustache',w:220,h:88,at:[240,306],draw(c){
    shape(c,'M0 -10C-24 -42 -66 -34 -78 -4C-86 14 -100 10 -104 -6C-116 40 -44 58 0 16C44 58 116 40 104 -6C100 10 86 14 78 -4C66 -34 24 -42 0 -10Z','#4a2618')
    shape(c,'M-66 6q22 18 44 2M66 6q-22 18-44 2',undefined,4,'#8a5232')
  }},
  {id:'lips',label:'Lipstick',w:140,h:80,at:[240,336],draw(c){
    shape(c,'M-64 -4C-40 -38 -18 -38 0 -22C18 -38 40 -38 64 -4C44 42 -44 42 -64 -4Z','#e3134f')
    shape(c,'M-64 -4Q-28 -10 0 -2Q28 -10 64 -4Q24 14 0 8T-64 -4Z','#7d0a2c',3)
    shape(c,'M-26 24q14 7 26 5',undefined,6,'#ff9dba')
  }},
  {id:'blush',label:'Blush',w:280,h:76,at:[240,280],draw(c){
    c.globalAlpha = .62
    for (const x of [-98,98]) oval(c,x,0,38,32,'#ff4d7e',0)
    c.globalAlpha = .9
    for (const x of [-98,98]) shape(c,'M'+(x-20)+' 9l9-19M'+(x-3)+' 9l9-19M'+(x+14)+' 9l9-19',undefined,4,'#d31f57')
  }},
  {id:'nose',label:'Clown nose',w:104,h:104,at:[240,268],draw(c){
    oval(c,0,0,46,46,'#f02534')
    oval(c,-15,-17,13,10,'#ffb6ad',0)
  }},
  {id:'crown',label:'Crown',w:240,h:150,at:[240,76],draw(c){
    shape(c,'M-100 62L-114 -48L-54 -4L0 -68L54 -4L114 -48L100 62Q0 44 -100 62Z','#ffcd1f')
    shape(c,'M-104 32Q0 14 104 32',undefined,5)
    for (const [x,y,color] of [[-110,-52,'#ff5a92'],[0,-66,'#ff5a92'],[110,-52,'#ff5a92'],[-62,42,'#27b8a5'],[0,37,'#e3134f'],[62,42,'#27b8a5']] as const) oval(c,x,y,10,10,color,4)
  }},
  {id:'brows',label:'Eyebrows',w:240,h:74,at:[240,160],draw(c){
    shape(c,'M-108 -20Q-60 -44 -16 18L-22 32Q-64 -4 -104 2ZM108 -20Q60 -44 16 18L22 32Q64 -4 104 2Z','#2e1a18')
  }},
  {id:'shades',label:'Sunglasses',w:264,h:100,at:[240,214],draw(c){
    shape(c,'M-124 -38H124L116 -20Q110 44 62 44T8 -14H-8Q-14 44 -62 44T-116 -20Z','#17121f')
    shape(c,'M-92 -18L-62 20M-72 -18L-52 8M36 -18L66 20M56 -18L76 8',undefined,7,'#8f86b8')
  }},
  {id:'beard',label:'Beard',w:264,h:176,at:[240,360],draw(c){
    shape(c,'M-122 -78Q-70 -34 -48 -48Q0 -70 48 -48Q70 -34 122 -78Q136 22 74 54Q56 84 38 62Q18 96 0 70Q-18 96 -38 62Q-56 84 -74 54Q-136 22 -122 -78Z','#f5f1ff')
    shape(c,'M-36 -20Q0 -36 36 -20Q22 8 0 8T-36 -20Z','#8e1f3b',5)
    shape(c,'M-82 -8q6 26 22 40M82 -8q-6 26-22 40M-22 28q2 14 8 22M22 28q-2 14-8 22',undefined,4,'#b9aed3')
  }},
  {id:'tears',label:'Tears',w:228,h:150,at:[240,300],draw(c){
    for (const x of [-70,70]) {
      shape(c,'M'+x+' -68Q'+(x+38)+' -8 '+(x+22)+' 12Q'+x+' 32 '+(x-22)+' 12Q'+(x-38)+' -8 '+x+' -68Z','#5cc8ff')
      shape(c,'M'+(x+x/3)+' 24Q'+(x+x/3+22)+' 54 '+(x+x/3)+' 64Q'+(x+x/3-22)+' 54 '+(x+x/3)+' 24Z','#5cc8ff',5)
      oval(c,x-9,-6,5,9,'#fff',0)
    }
  }},
]

export function stick(c:Ink,{stamp,x,y,scale,angle}:Sticker) {
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(scale,scale)
  c.lineJoin = c.lineCap = 'round'
  stamp.draw(c)
  c.restore()
}
