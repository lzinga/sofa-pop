import fs from 'node:fs'
import path from 'node:path'

// A low purr, a pair of chirps, and a rising questioning trill.
const rate=24000
function entrance(name:string, notes:[number,number,number,number,number][]) {
  const samples=new Float32Array(Math.ceil(rate*.67))
  const tau=Math.PI*2
  for(const [start,duration,low,peak,end] of notes) {
    let phase=0
    for(let i=0;i<rate*duration;i++){
      const t=i/rate, k=t/duration
      const pitch=k<.32 ? low+(peak-low)*k/.32 : peak+(end-peak)*(k-.32)/.68
      phase+=tau*pitch*(1+.022*Math.sin(tau*9*t))/rate
      const gain=Math.min(1,36*t)*Math.pow(1-k,.45)
      const voice=Math.sin(phase)+.42*Math.sin(2*phase)+.24*Math.sin(3*phase)
      samples[i+Math.round(start*rate)]+=gain*voice*(name==='lucky'?.78+.2*Math.sin(tau*23*t):1)
    }
  }
  const data=Buffer.alloc(44+samples.length*2)
  data.write('RIFF')
  data.writeUInt32LE(data.length-8,4)
  data.write('WAVEfmt ',8)
  data.writeUInt32LE(16,16)
  data.writeUInt16LE(1,20)
  data.writeUInt16LE(1,22)
  data.writeUInt32LE(rate,24)
  data.writeUInt32LE(rate*2,28)
  data.writeUInt16LE(2,32)
  data.writeUInt16LE(16,34)
  data.write('data',36)
  data.writeUInt32LE(data.length-44,40)
  samples.forEach((v,i)=>data.writeInt16LE(Math.round(11300*v),44+2*i))
  fs.writeFileSync(path.join(__dirname,'joins',name+'.wav'),data)
}
entrance('lucky',[[0,.58,214,314,181]])
entrance('frisky',[[0,.19,440,718,610],[.23,.28,508,841,438]])
entrance('pippin',[[0,.24,335,477,358],[.22,.36,358,409,688]])
