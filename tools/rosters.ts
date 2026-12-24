/** Regenerate the two illustrated playtest casts and their mono PCM join chimes. */
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'

const ink = 0x281332, cream = 0xfff4d4, pink = 0xff306e, lemon = 0xffdb18, aqua = 0x17e6ef
const tau = Math.PI * 2
const size = 302
type Point = [number, number]
const colors = [0xff7125,0x72b8ff,0xf85bd2,0xffd21e,0x1fdbbb,0xaf7dfb,0xef354d,0xa1df37,0xffab87,0x4894ff]

function noise(seed:number) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296)
}

function portrait(i:number, monster:boolean) {
  // Render in 151 design units with a 2x supersampled output.
  const scale = 4, w = size*2, pixels = new Int32Array(w*w).fill(-1)
  const random = noise(782+i)
  function span(y:number,x0:number,x1:number,color:number) {
    if (y<0 || y>=w) return
    pixels.fill(color,y*w+Math.max(0,Math.round(x0*scale)),y*w+Math.min(w,Math.round(x1*scale)))
  }
  function oval(x:number,y:number,rx:number,ry:number,color:number,border=0) {
    if (border) oval(x,y,rx+border,ry+border,ink)
    for(let row=Math.ceil((y-ry)*scale);row<(y+ry)*scale;row++){
      const dx=rx*Math.sqrt(Math.max(0,1-((row/scale-y)/ry)**2))
      span(row,x-dx,x+dx,color)
    }
  }
  function poly(points:Point[],color:number) {
    for(let row=0;row<w;row++){
      const y=row/scale, xs:number[]=[]
      points.forEach(([x1,y1],k)=>{
        const [x2,y2]=points[(k+1)%points.length]
        if((y1<=y && y2>y)||(y1>y && y2<=y)) xs.push(x1+(x2-x1)*(y-y1)/(y2-y1))
      })
      xs.sort((a,b)=>a-b)
      for(let j=0;j<xs.length;j+=2)span(row,xs[j],xs[j+1],color)
    }
  }
  function line(points:Point[],r:number,color:number){
    points.forEach(([x,y],k)=>{
      oval(x,y,r,r,color)
      if(!k)return
      const [a,b]=points[k-1],angle=Math.atan2(y-b,x-a)
      const dx=Math.sin(angle)*r,dy=-Math.cos(angle)*r
      poly([[x+dx,y+dy],[x-dx,y-dy],[a-dx,b-dy],[a+dx,b+dy]],color)
    })
  }
  function sticker(points:Point[],color:number){
    poly(points,color)
    line([...points,points[0]],2,ink)
  }
  const cx=75,cy=82,fur=colors[i],accent=[aqua,pink,lemon,0x96ec41,0xff8663][i%5]
  if(monster){
    const rx=48+4*(i%3),ry=57-4*(i%4)
    const trim=colors[(i+5)%10]
    oval(cx,cy-6,rx+3,ry+2,trim,4)
    for(const d of [-1,1]){
      const x=cx+34*d
      if(i%3===0)sticker([[x-14*d,42],[x+2*d,11],[x+10*d,27],[x+12*d,47]],cream)
      if(i%3===1){
        line([[cx,52],[x,15]],3,ink)
        oval(x,14,8,8,trim,3)
      }
      if(i%3===2)oval(x,36,15,21,fur,3)
      oval(cx+d*rx,cy,15,25,trim,4)
      line([[cx+d*(rx+9),cy-6],[cx+d*(rx+9),cy+6]],2,cream)
    }
    // Scalloped silhouette and tiny highlighted fibres.
    for(let layer=0;layer<2;layer++){
      for(let k=0;k<54;k++){
        const t=k*tau/54,r=3+Math.sin(k*73)*2
        oval(cx+(rx-3)*Math.cos(t),cy+(ry-3)*Math.sin(t),r+3-3*layer,r+3-3*layer,layer?fur:ink)
      }
    }
    oval(cx,cy,rx-2,ry-2,fur)
    for(let k=0;k<220;k++){
      const t=tau*random(),f=.7+.23*random()
      const x=cx+rx*f*Math.cos(t),y=cy+ry*f*Math.sin(t)
      line([[x,y],[x+2*Math.cos(t),y+2*Math.sin(t)]],.6,y>85?ink:cream)
    }
  }else{
    sticker([[21,37],[114,28],[135,122],[35,141]],accent)
    sticker([[25,29],[119,29],[129,43],[129,129],[21,129],[21,42]],cream)
    sticker([[111,29],[111,44],[129,44]],accent)
    for(let j=0;j<3;j++){
      const x=29+j*32
      for(let k=0;k<3;k++)line([[x,113+5*k],[x+24-(k===2?6:0),113+5*k]],1,ink)
    }
    line([[28,48],[121,48]],2,ink)
    for(let x=27;x<=123;x+=4)for(let y=54;y<108;y+=4)if(x<42||x>108)oval(x,y,1,1,0xbc847b)
    // Each editor wears a different paper-cut accessory.
    switch(i%5){
      case 0: sticker([[37,40],[29,12],[54,26],[70,6],[86,25],[107,12],[99,40]],i?accent:lemon);break
      case 1: oval(65,26,44,17,accent,3);oval(95,39,37,6,accent,3);oval(63,11,6,4,cream,2);break
      case 2: sticker([[25,40],[53,22],[99,9],[121,39]],accent);line([[53,22],[83,40],[99,9]],2,ink);break
      case 3: sticker([[42,41],[47,10],[104,10],[109,41]],accent);line([[33,40],[118,40]],4,ink);line([[51,29],[99,29]],3,cream);break
      case 4: sticker([[77,26],[108,10],[106,44],[77,28],[43,44],[43,10]],accent);oval(76,27,11,11,lemon,3);break
    }
  }
  const eyes=monster&&i%4===2?[cx]:[52,98]
  for(const x of eyes){
    const big=eyes.length===1, r=big?19:13
    if(!monster){
      line([[69,69],[81,69]],4,ink)
      if(i%2===0)oval(x,70,19,18,accent,3)
      else sticker([[x-20,55],[x+19,54],[x+15,84],[x-15,85]],accent)
    }
    if(monster && (i%5===0 || (i%5===3 && x>75))){
      line([[x-10,71],[x-4,64],[x+3,63],[x+9,69]],3.5,ink)
    }else{
      oval(x,69,r,r,0xffffff,2)
      const px=x+((i%3)-1)*4
      oval(px,70,r*.55,r*.68,ink)
      oval(px-2,66,2.8,2.8,0xffffff)
    }
  }
  if(i%4===1)line([[60,95],[68,101],[79,102],[90,95]],3,ink)
  else{
    const r=i%4===2?9:21
    oval(cx,monster?104:99,r,monster?14:10,ink)
    oval(cx+1,monster?111:104,r*.63,monster?6:4,pink)
    if(r>10)for(const x of [65,85])oval(x,monster?94:93,3,4,cream)
  }
  if(!monster&&i%3===0)for(const d of [-1,1]){
    const x=cx+12*d
    oval(x,91,12,5,ink)
    line([[x,91],[x+11*d,94],[x+17*d,89]],2,ink)
  }
  const image=new PNG({width:size,height:size})
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dst=(y*size+x)*4,src=2*(y*w+x)
    let count=0,red=0,green=0,blue=0
    for(const offset of [0,1,w,w+1]){
      const c=pixels[src+offset]
      if(c<0)continue
      count++;red+=c>>16;green+=c>>8&255;blue+=c&255
    }
    if(count)image.data.set([red/count,green/count,blue/count,Math.round(count*255/4)],dst)
  }
  return PNG.sync.write(image)
}

function chime(i:number, synth:boolean){
  const rate=24000,n=Math.floor(rate*.52), wav=Buffer.alloc(44+n*2),rand=noise(113+i)
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32)
  wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*2,40)
  const root=(synth?130.81:329.63)*2**([0,2,4,7,9,12,14,16,19,21][i]/12)
  for(let j=0;j<n;j++){
    const t=j/rate
    let out=0
    for(let k=0;k<3;k++){
      const a=t-k*(.069+.008*(i%4))
      if(a<0)continue
      const pitch=root*[1,i%2?.75:1.25,i%3?1.5:2][k]
      const phase=tau*pitch*a
      const tone=synth?Math.sin(phase+2*Math.sin(tau*7*a))+.23*Math.sin(2*phase):
        Math.sin(phase)+.31*Math.sin(phase*2.01)+.65*(rand()-.5)*Math.exp(-a*150)
      out+=tone*Math.min(1,a*300)*Math.exp(-a*(synth?12:18))
    }
    wav.writeInt16LE(Math.round(out*9800*Math.min(1,(n-j)/400)),44+j*2)
  }
  return wav
}

for(const id of ['front-page-faces','noise-complaint']){
  const base=path.resolve(__dirname,'../games',id)
  const {cast}=JSON.parse(fs.readFileSync(path.join(base,'game.json'),'utf8'))
  for(const subdir of ['art/cast','audio/joins']) fs.mkdirSync(path.join(base,subdir),{recursive:true})
  for(const [i,actor] of cast.entries()){
    const monster=id==='noise-complaint'
    if(!/^[a-z][a-z0-9-]*$/.test(actor.id)||i>=colors.length) throw Error('Check cast for '+id)
    fs.writeFileSync(path.join(base,'art/cast',actor.id+'.png'),portrait(i,monster))
    fs.writeFileSync(path.join(base,'audio/joins',actor.id+'.wav'),chime(i,monster))
  }
  console.log(id,cast.length,'portraits and join chimes')
}
