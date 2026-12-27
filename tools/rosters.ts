/** Run with npx tsx tools/rosters.ts to regenerate casts that provide roster.ts. Add game IDs to limit it. */
import fs from 'node:fs'
import path from 'node:path'
import { PNG } from 'pngjs'

const ink = 0x281332, cream = 0xfff4d4
const tau = Math.PI * 2
const size = 302
type Point = [number, number]

function noise(seed:number) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296)
}

export interface Roster {
  draw(i:number, pen:ReturnType<typeof drawing>):void
  frequency:number
  decay:number
  tone(phase:number, age:number, random:()=>number):number
}

function drawing(i:number) {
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
  function eye(x:number,r:number){
    oval(x,69,r,r,0xffffff,2)
    const px=x+((i%3)-1)*4
    oval(px,70,r*.55,r*.68,ink)
    oval(px-2,66,2.8,2.8,0xffffff)
  }
  function png(){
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
  return {ink,cream,random,oval,line,sticker,eye,png}
}

function chime(i:number, roster:Roster){
  const rate=24000,n=Math.floor(rate*.52), wav=Buffer.alloc(44+n*2),rand=noise(113+i)
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32)
  wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*2,40)
  const root=roster.frequency*2**([0,2,4,7,9,12,14,16,19,21][i]/12)
  for(let j=0;j<n;j++){
    const t=j/rate
    let out=0
    for(let k=0;k<3;k++){
      const a=t-k*(.069+.008*(i%4))
      if(a<0)continue
      const pitch=root*[1,i%2?.75:1.25,i%3?1.5:2][k]
      const phase=tau*pitch*a
      const tone=roster.tone(phase,a,rand)
      out+=tone*Math.min(1,a*300)*Math.exp(-a*roster.decay)
    }
    wav.writeInt16LE(Math.round(out*9800*Math.min(1,(n-j)/400)),44+j*2)
  }
  return wav
}

/** Draw the portraits and join sounds of the game in one folder. */
export function drawCast(base:string){
  const {roster}:{roster:Roster}=require(path.join(base,'roster.ts'))
  const {id,cast}=JSON.parse(fs.readFileSync(path.join(base,'game.json'),'utf8'))
  for(const subdir of ['art/cast','audio/joins']) fs.mkdirSync(path.join(base,subdir),{recursive:true})
  for(const [i,actor] of cast.entries()){
    if(!/^[a-z][a-z0-9-]*$/.test(actor.id)||i>=10) throw Error('Check cast for '+id)
    const pen=drawing(i)
    roster.draw(i,pen)
    fs.writeFileSync(path.join(base,'art/cast',actor.id+'.png'),pen.png())
    fs.writeFileSync(path.join(base,'audio/joins',actor.id+'.wav'),chime(i,roster))
  }
  console.log(id,cast.length,'portraits and join chimes')
}

if(require.main===module) {
  const games=path.resolve(__dirname,'../games')
  const wanted=process.argv.slice(2)
  for(const id of wanted) if(!fs.existsSync(path.join(games,id,'roster.ts'))) throw Error('No roster.ts in games/'+id)
  for(const id of wanted.length?wanted:fs.readdirSync(games))
    if(fs.existsSync(path.join(games,id,'roster.ts'))) drawCast(path.join(games,id))
}
