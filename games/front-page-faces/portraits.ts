import { side } from './warp'

type Ink = CanvasRenderingContext2D
type Paint = string|CanvasGradient|undefined
/** Starting pictures drawn in code. Every face looks straight ahead, with its eyes at 180 and 300 by 215. */
export interface Portrait { id:string; label:string; draw:(c:Ink)=>void }

const ink = '#2b1726'
function shape(c:Ink,d:string,fill:Paint,line = 7,color = ink) {
  const path = new Path2D(d)
  if (fill) { c.fillStyle = fill; c.fill(path) }
  if (line) { c.lineWidth = line; c.strokeStyle = color; c.stroke(path) }
}
function oval(c:Ink,x:number,y:number,rx:number,ry:number,fill:Paint,line = 7,color = ink) {
  c.beginPath()
  c.ellipse(x,y,rx,ry,0,0,Math.PI*2)
  if (fill) { c.fillStyle = fill; c.fill() }
  if (line) { c.lineWidth = line; c.strokeStyle = color; c.stroke() }
}
function glow(c:Ink,light:string,dark:string,x = 200,y = 170,r = 250) {
  const g = c.createRadialGradient(x,y,20,x,y,r)
  g.addColorStop(0,light)
  g.addColorStop(1,dark)
  return g
}
/** A studio backdrop with loose brush strokes, like an old oil painting. */
function backdrop(c:Ink,light:string,dark:string,stroke:string) {
  c.fillStyle = glow(c,light,dark,240,200,350)
  c.fillRect(0,0,side,side)
  c.lineWidth = 15
  c.strokeStyle = stroke
  c.globalAlpha = .13
  for (let i=0;i<46;i++) {
    const x = i*97%520-20, y = i*173%520-20, a = i*2.4
    c.beginPath()
    c.moveTo(x,y)
    c.quadraticCurveTo(x+34*Math.cos(a),y+34*Math.sin(a),x+58,y+20*Math.sin(a*2))
    c.stroke()
  }
  c.globalAlpha = 1
}
function eyes(c:Ink,iris:string,{rx=32,ry=27,look=0,lid='' as string}={}) {
  for (const x of [180,300]) {
    oval(c,x,215,rx,ry,'#fffdf6',6)
    oval(c,x+look,217,15,16,iris,0)
    oval(c,x+look,217,8,9,ink,0)
    oval(c,x+look+5,211,4,4,'#fff',0)
    if (!lid) continue
    c.save()
    c.beginPath()
    c.ellipse(x,215,rx,ry,0,0,Math.PI*2)
    c.clip()
    c.fillStyle = lid
    c.fillRect(x-rx,215-ry,rx*2,ry*.85)
    c.restore()
    oval(c,x,215,rx,ry,undefined,6)
    shape(c,'M'+(x-rx)+' '+(212)+'h'+rx*2,undefined,6)
  }
}
function brows(c:Ink,color:string,tilt = 0,y = 166,width = 14) {
  shape(c,'M145 '+(y+8-tilt)+'Q178 '+(y-14)+' 212 '+(y+tilt),undefined,width,color)
  shape(c,'M335 '+(y+8-tilt)+'Q302 '+(y-14)+' 268 '+(y+tilt),undefined,width,color)
}
function blush(c:Ink,color:string) {
  c.globalAlpha = .45
  oval(c,152,275,29,18,color,0)
  oval(c,328,275,29,18,color,0)
  c.globalAlpha = 1
}
const nose = (c:Ink,fill:Paint) => shape(c,'M232 222Q214 268 212 278Q220 298 240 294Q262 298 268 278Q264 264 254 246',fill,6)
const face = 'M128 190Q126 92 240 92T352 190Q360 290 318 346Q282 392 240 392T162 346Q120 290 128 190Z'

export const portraits:Portrait[] = [
  {id:'duchess',label:'Fancy duchess',draw(c){
    backdrop(c,'#6f8f86','#263e44','#d9e4b8')
    shape(c,'M20 490Q60 392 172 384H308Q420 392 460 490Z',glow(c,'#c2517c','#6b1f4b',240,390,240))
    // A tower of powdered curls, wider than is sensible.
    for (const [x,y,r] of [[240,44,62],[170,66,52],[312,66,52],[112,122,46],[368,122,46],[96,196,42],[384,196,42],[98,270,40],[382,270,40],[112,336,34],[368,336,34],[206,100,46],[276,100,46]])
      { oval(c,x,y,r,r*.92,glow(c,'#fffdf4','#cfc6d6',x-12,y-14,r*1.5),6)
        shape(c,'M'+(x-r*.5)+' '+y+'q'+r*.45+' '+-r*.6+' '+r*.8+' 0t'+-r*.5+' '+r*.3,undefined,4,'#a99db5') }
    shape(c,face,glow(c,'#ffe9db','#eeb9a2'))
    blush(c,'#f0507f')
    eyes(c,'#3e79b7',{lid:'#a9c7ce'})
    brows(c,'#8a6a6a',-4,160,8)
    nose(c,'#f9d2be')
    shape(c,'M206 330Q224 316 240 326Q256 316 274 330Q240 362 206 330Z','#d5234e',5)
    oval(c,300,316,6,6,ink,0)
    for (const x of [150,195,240,285,330]) oval(c,x,414+Math.abs(x-240)*-.14+12,17,17,glow(c,'#fff','#d3cbdc',x-5,415,24),5)
  }},
  {id:'pirate',label:'Salty pirate',draw(c){
    backdrop(c,'#f0b866','#a04f36','#fff0b0')
    shape(c,'M36 490Q70 396 176 386H304Q410 396 444 490Z','#2f5d8c')
    shape(c,'M126 200Q88 330 134 402L190 380V180ZM354 200Q392 330 346 402L290 380V180Z','#3b2320')
    shape(c,face,glow(c,'#f0b081','#b8693f'))
    eyes(c,'#3b7d4f')
    // Eyepatch
    shape(c,'M126 176L352 150',undefined,9)
    shape(c,'M258 186Q300 172 342 184Q344 250 300 256Q256 250 258 186Z','#241420')
    brows(c,'#3b2320',10,170,17)
    nose(c,'#d98a5b')
    shape(c,'M142 300Q176 284 206 312Q240 292 274 312Q304 284 338 300Q352 420 240 446Q128 420 142 300Z','#4a2a24')
    shape(c,'M196 340Q240 372 286 336Q276 388 240 388T196 340Z','#fff4dd',6)
    shape(c,'M228 353v32M250 354v32',undefined,5)
    shape(c,'M212 354l17 3v24l-13-8Z','#f2b705',4)
    // Hat
    shape(c,'M44 156Q30 30 150 40Q240 -28 330 40Q450 30 436 156Q240 72 44 156Z',glow(c,'#4b3557','#1f1226',220,60,240))
    shape(c,'M44 156Q240 72 436 156',undefined,12,'#f2b705')
    oval(c,240,66,24,21,'#fff4dd',5)
    oval(c,231,64,5,6,ink,0); oval(c,249,64,5,6,ink,0)
    shape(c,'M206 100L274 82M206 82L274 100',undefined,9,'#fff4dd')
    oval(c,120,312,13,15,undefined,7,'#f2b705')
  }},
  {id:'granny',label:'Cool granny',draw(c){
    backdrop(c,'#f8d0d8','#c76f93','#fff')
    oval(c,240,54,58,50,glow(c,'#f3eefc','#a99ac9',225,40,80))
    shape(c,'M110 232Q82 66 240 66T370 232Q398 250 372 300Q240 60 108 300Q82 250 110 232Z',glow(c,'#f3eefc','#a99ac9'))
    shape(c,'M40 490Q70 402 180 388H300Q410 402 440 490Z','#34a08c')
    shape(c,face,glow(c,'#ffdcc0','#e2a27d'))
    shape(c,'M122 206Q124 96 240 96T358 206Q330 128 240 134T122 206Z','#d6cbea')
    blush(c,'#ef6d7b')
    eyes(c,'#7b5436')
    // Glasses with a chain
    c.globalAlpha = .28
    oval(c,180,217,53,47,'#bfeaff',0); oval(c,300,217,53,47,'#bfeaff',0)
    c.globalAlpha = 1
    oval(c,180,217,53,47,undefined,10,'#b62d5f'); oval(c,300,217,53,47,undefined,10,'#b62d5f')
    shape(c,'M233 210q7-8 14 0',undefined,10,'#b62d5f')
    c.setLineDash([3,11]); c.lineCap = 'round'
    shape(c,'M126 220Q84 330 132 400M354 220Q396 330 348 400',undefined,8,'#ffce16')
    c.setLineDash([])
    brows(c,'#9c8dbd',-3,150,10)
    nose(c,'#f4bd99')
    shape(c,'M186 320Q240 350 294 320Q284 372 240 372T186 320Z','#8e1f3b',6)
    shape(c,'M200 328Q240 344 280 328L276 340Q240 354 204 340Z','#fff',0)
    shape(c,'M142 244l-16 8M144 258l-13 12M338 244l16 8M336 258l13 12M206 304q-14 8-18 22M274 304q14 8 18 22',undefined,4,'#b97352')
  }},
  {id:'viking',label:'Big viking',draw(c){
    backdrop(c,'#a8d4e8','#3f7294','#fff')
    shape(c,'M20 490Q60 400 176 386H304Q420 400 460 490Z','#8a6344')
    shape(c,'M100 134Q20 122 26 22Q74 82 136 82ZM380 134Q460 122 454 22Q406 82 344 82Z',glow(c,'#fff8e2','#cdb88c',240,60,240))
    shape(c,face,glow(c,'#ffd0ac','#dd8c66'))
    blush(c,'#ea5a4e')
    eyes(c,'#2f78bd',{ry:24})
    shape(c,'M116 176Q112 36 240 36T364 176Q240 134 116 176Z',glow(c,'#dfe7ee','#7a8896',200,70,200))
    shape(c,'M116 176Q240 134 364 176L362 148Q240 108 118 148Z','#c78b2c')
    for (const x of [146,192,240,288,334]) oval(c,x,154-Math.max(0,24-Math.abs(x-240)*.24)+4,6,6,'#fff0c2',3)
    brows(c,'#d9772b',9,180,18)
    shape(c,'M122 270Q160 300 204 298Q240 280 276 298Q320 300 358 270Q376 392 306 430L286 474L262 440L240 480L216 440L194 474L174 430Q104 392 122 270Z',glow(c,'#ffae4d','#c65b1d',220,320,180))
    shape(c,'M150 330q14 44 34 70M330 330q-14 44-34 70M216 392v30M264 392v30',undefined,5,'#a5470f')
    shape(c,'M204 338Q240 322 276 338Q262 372 240 372T204 338Z','#7a1f2f',6)
    shape(c,'M216 340Q240 332 264 340v8h-48Z','#fff',0)
    nose(c,'#f5a884')
  }},
  {id:'robot',label:'Rusty robot',draw(c){
    backdrop(c,'#ffe08a','#ee8c47','#fff')
    shape(c,'M60 490V430Q60 404 90 404H390Q420 404 420 430V490Z','#5f8492')
    shape(c,'M196 376H284V408H196Z','#46606d')
    shape(c,'M240 92V44',undefined,12)
    oval(c,240,34,20,20,glow(c,'#ffb3a0','#e0322f',234,28,24))
    shape(c,'M72 196H112V292H72ZM368 196H408V292H368Z','#e8a13a')
    shape(c,'M136 88H344Q374 88 374 118V350Q374 380 344 380H136Q106 380 106 350V118Q106 88 136 88Z',glow(c,'#d5eef0','#6fa3ae'))
    shape(c,'M110 324Q138 316 142 344T172 376H136Q110 376 110 350ZM334 92Q330 116 352 118T370 138V118Q370 92 344 92Z','#c9763f',4)
    for (const [x,y] of [[132,114],[348,354]]) oval(c,x,y,8,8,'#46606d',4)
    oval(c,180,215,44,44,'#1f3440'); oval(c,300,215,44,44,'#1f3440')
    oval(c,180,215,25,25,glow(c,'#ffffc4','#ffbf1f',176,208,30),0); oval(c,300,215,25,25,glow(c,'#ffffc4','#ffbf1f',296,208,30),0)
    oval(c,180,215,8,8,ink,0); oval(c,300,215,8,8,ink,0)
    shape(c,'M136 152L216 142M344 142L264 152',undefined,14)
    shape(c,'M240 246L262 288H218Z','#e0533f',6)
    shape(c,'M160 314H320Q328 314 328 322V346Q328 354 320 354H160Q152 354 152 346V322Q152 314 160 314Z','#f8fbf2')
    shape(c,'M184 314v40M212 314v40M240 314v40M268 314v40M296 314v40M152 334h176',undefined,5)
  }},
  {id:'cat',label:'Royal cat',draw(c){
    backdrop(c,'#a5405a','#4a1531','#ffc58a')
    shape(c,'M20 490Q60 380 240 380T460 490Z','#6a2c86')
    shape(c,'M70 440Q240 330 410 440L430 490H50Z','#fff8ea')
    for (const [x,y] of [[112,446],[176,420],[240,440],[304,420],[368,446]]) shape(c,'M'+x+' '+y+'l8 18h-16Z',ink,3)
    shape(c,'M100 212L86 46L208 112ZM380 212L394 46L272 112Z',glow(c,'#ffc079','#dd7a34'))
    shape(c,'M112 156L108 82L166 116ZM368 156L372 82L314 116Z','#ff9fae',5)
    shape(c,'M92 236Q92 98 240 98T388 236Q396 388 240 392T92 236Z',glow(c,'#ffc887','#e07c35'))
    shape(c,'M240 102V150M206 106L212 146M274 106L268 146M98 258h42M102 290l38-6M382 258h-42M378 290l-38-6',undefined,12,'#b9521d')
    c.fillStyle = '#fff3df'
    oval(c,206,308,46,38,'#fff3df',0); oval(c,274,308,46,38,'#fff3df',0); oval(c,240,346,36,28,'#fff3df',0)
    for (const x of [180,300]) {
      oval(c,x,215,37,34,'#d6ec63',6)
      oval(c,x,215,10,28,ink,0)
      oval(c,x+7,203,6,7,'#fff',0)
    }
    shape(c,'M143 200Q180 168 217 200Q180 188 143 200ZM263 200Q300 168 337 200Q300 188 263 200Z','#e07c35',5)
    shape(c,'M220 268Q240 258 260 268Q254 290 240 292T220 268Z','#e84f77',5)
    shape(c,'M240 292V312Q222 340 194 322M240 312Q258 340 286 322',undefined,6)
    shape(c,'M160 300L60 282M160 314L58 322M320 300L420 282M320 314L422 322',undefined,4,'#fff8ea')
    shape(c,'M172 92L160 18L206 50L240 6L274 50L320 18L308 92Q240 76 172 92Z',glow(c,'#ffe66b','#e6a01b',230,40,90))
    oval(c,240,62,9,11,'#e0322f',4); oval(c,196,68,6,8,'#2f9fbd',4); oval(c,284,68,6,8,'#2f9fbd',4)
  }},
  {id:'alien',label:'Puzzled alien',draw(c){
    c.fillStyle = glow(c,'#5a3d9c','#160d38',240,200,340)
    c.fillRect(0,0,side,side)
    for (let i=0;i<44;i++) oval(c,i*149%480,i*83%480,1.5+i%3,1.5+i%3,'#fff7c9',0)
    oval(c,410,82,38,38,glow(c,'#ffc48c','#d8566d',398,70,50),5)
    shape(c,'M350 100Q410 104 470 62',undefined,8,'#ffe08a')
    shape(c,'M90 490Q110 404 200 392H280Q370 404 390 490Z','#e94f8a')
    shape(c,'M166 102Q140 50 110 44M314 102Q340 50 370 44',undefined,12,'#4c9c3b')
    oval(c,106,42,19,19,glow(c,'#fff6a5','#f3a51b',100,36,24)); oval(c,374,42,19,19,glow(c,'#fff6a5','#f3a51b',368,36,24))
    shape(c,'M86 214Q80 76 240 76T394 214Q392 300 306 356Q270 398 240 398T174 356Q88 300 86 214Z',glow(c,'#cdf78b','#5fb345'))
    for (const x of [180,300]) {
      oval(c,x,215,47,42,'#1b1033',7)
      oval(c,x-14,199,13,11,'#fff',0); oval(c,x+15,232,6,6,'#a78bff',0)
    }
    oval(c,240,146,27,23,'#fffdf6',6); oval(c,246,148,11,11,'#1b1033',0); oval(c,250,143,4,4,'#fff',0)
    oval(c,231,276,5,7,'#357a2d',0); oval(c,249,276,5,7,'#357a2d',0)
    shape(c,'M196 332Q222 314 240 332T286 326',undefined,8)
    for (const [x,y,r] of [[122,268,12],[138,292,7],[352,276,13],[336,122,10],[142,134,9]]) oval(c,x,y,r,r*.8,'#4c9c3b',0)
  }},
  {id:'chef',label:'Proud chef',draw(c){
    backdrop(c,'#b8e0a0','#4d9468','#fffbd0')
    shape(c,'M30 490Q60 402 176 388H304Q420 402 450 490Z','#fffdf6')
    shape(c,'M164 392Q240 436 316 392L302 436Q240 458 178 436Z','#e0433c')
    oval(c,122,232,20,30,'#c07a50'); oval(c,358,232,20,30,'#c07a50')
    shape(c,face,glow(c,'#d99866','#9c5a37'))
    shape(c,'M126 214Q122 130 150 120V206ZM354 214Q358 130 330 120V206Z','#2a1a1c')
    blush(c,'#d6453c')
    eyes(c,'#5a3520',{look:4})
    brows(c,'#2a1a1c',-7,164,16)
    shape(c,'M118 146Q48 130 62 66Q82 8 154 28Q190 -20 240 -4Q290 -20 326 28Q398 8 418 66Q432 130 362 146Z',glow(c,'#fff','#d5dbe6',210,30,230))
    shape(c,'M118 106H362V152Q240 130 118 152Z','#fffdf6')
    shape(c,'M172 100Q166 70 176 50M240 100V44M308 100Q314 70 304 50',undefined,5,'#b3bccb')
    nose(c,'#c58257')
    shape(c,'M240 304Q202 284 176 306Q152 324 132 300Q138 344 184 340Q222 338 240 316Q258 338 296 340Q342 344 348 300Q328 324 304 306Q278 284 240 304Z','#2a1a1c',4)
    shape(c,'M206 348Q240 366 274 348Q266 378 240 378T206 348Z','#8e1f2b',5)
  }},
]

/** Draw a stock face, or an emoji on halftone newsprint, over the whole picture. */
export function paintFace(c:Ink,id:string) {
  c.save()
  c.lineJoin = c.lineCap = 'round'
  const portrait = portraits.find(p => p.id === id)
  if (portrait) portrait.draw(c)
  else {
    c.fillStyle = '#ffe08a'
    c.fillRect(0,0,side,side)
    c.fillStyle = '#ffc94a'
    for (let y=0;y<side;y+=20) for (let x=y/20%2*10;x<side;x+=20) {
      c.beginPath()
      c.arc(x,y,4.5,0,7)
      c.fill()
    }
    // Some phones refuse to draw very large emoji, so draw a smaller one and enlarge it.
    const small = document.createElement('canvas')
    small.width = small.height = 240
    const s = small.getContext('2d')!
    s.font = '176px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'
    s.textAlign = 'center'
    s.textBaseline = 'alphabetic'
    const {actualBoundingBoxAscent:up,actualBoundingBoxDescent:down} = s.measureText(id)
    s.fillText(id,120,120+((up-down)/2 || 62))
    c.imageSmoothingQuality = 'high'
    c.drawImage(small,0,0,side,side)
  }
  c.restore()
}
