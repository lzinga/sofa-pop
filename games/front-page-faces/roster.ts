import type { Roster } from '../../tools/rosters'

const pink=0xff306e, lemon=0xffdb18, aqua=0x17e6ef

export const roster:Roster={
  frequency:329.63,
  decay:18,
  tone:(phase,a,rand)=>Math.sin(phase)+.31*Math.sin(phase*2.01)+.65*(rand()-.5)*Math.exp(-a*150),
  draw(i,{ink,cream,oval,line,sticker,eye}){
    const cx=75,accent=[aqua,pink,lemon,0x96ec41,0xff8663][i%5]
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
    for(const x of [52,98]){
      line([[69,69],[81,69]],4,ink)
      if(i%2===0)oval(x,70,19,18,accent,3)
      else sticker([[x-20,55],[x+19,54],[x+15,84],[x-15,85]],accent)
      eye(x,13)
    }
    if(i%4===1)line([[60,95],[68,101],[79,102],[90,95]],3,ink)
    else{
      const r=i%4===2?9:21
      oval(cx,99,r,10,ink)
      oval(cx+1,104,r*.63,4,pink)
      if(r>10)for(const x of [65,85])oval(x,93,3,4,cream)
    }
    if(i%3===0)for(const d of [-1,1]){
      const x=cx+12*d
      oval(x,91,12,5,ink)
      line([[x,91],[x+11*d,94],[x+17*d,89]],2,ink)
    }
  }
}
