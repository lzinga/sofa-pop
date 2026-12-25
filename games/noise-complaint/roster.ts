import type { Roster } from '../../tools/rosters'

const colors = [0xff7125,0x72b8ff,0xf85bd2,0xffd21e,0x1fdbbb,0xaf7dfb,0xef354d,0xa1df37,0xffab87,0x4894ff]
const tau=Math.PI*2, pink=0xff306e

export const roster:Roster={
  frequency:130.81,
  decay:12,
  tone:(phase,a)=>Math.sin(phase+2*Math.sin(tau*7*a))+.23*Math.sin(2*phase),
  draw(i,{ink,cream,random,oval,line,sticker,eye}){
    const cx=75,cy=82,fur=colors[i]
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
    const eyes=i%4===2?[cx]:[52,98]
    for(const x of eyes){
      if(i%5===0 || (i%5===3 && x>75)) line([[x-10,71],[x-4,64],[x+3,63],[x+9,69]],3.5,ink)
      else eye(x,eyes.length===1?19:13)
    }
    if(i%4===1)line([[60,95],[68,101],[79,102],[90,95]],3,ink)
    else{
      const r=i%4===2?9:21
      oval(cx,104,r,14,ink)
      oval(cx+1,111,r*.63,6,pink)
      if(r>10)for(const x of [65,85])oval(x,94,3,4,cream)
    }
  }
}
