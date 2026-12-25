import type { Roster } from '../../tools/rosters'

const pink=0xff2572, yellow=0xffcf19, aqua=0x08dad4
const trim=[0x4de98c,yellow,aqua,0xff8c23,pink,0x9c76ff,0xff6639,0xed8f65,0x559eff,0xb1dd35]

export const roster:Roster={
  frequency:196,
  decay:17,
  tone:(phase,age,rand)=>.74*Math.sin(phase+Math.exp(-42*age)*3)+.24*Math.sin(phase*3)+.18*(rand()-.5)*Math.exp(-age*65),
  draw(i,{ink,cream,oval,line,sticker,eye}){
    const color=trim[i]
    // Hinged arms and gloved hands around an outlined card.
    for(const side of [-1,1]){
      const hand=75+side*60, y=side===1?43:92
      line([[75+side*42,77],[hand,80],[hand,y]],4,ink)
      oval(hand,y,10,11,cream,3)
      oval(hand-6*side,y+4,5,6,cream,1)
      line([[75+side*21,110],[75+side*27,134]],5,ink)
      oval(75+side*33,137,16,9,color,3)
    }
    sticker([[27,32],[34,25],[116,25],[123,32],[123,113],[116,120],[34,120],[27,113]],color)
    sticker([[33,36],[39,31],[111,31],[117,36],[117,109],[111,114],[39,114],[33,109]],cream)
    for(const [x,y] of [[42,41],[108,104]]) sticker([[x,y-6],[x+4,y],[x,y+6],[x-4,y]],color)
    if(i===4)eye(75,23)
    else if(i===6){
      for(const x of [54,95]){oval(x,67,18,14,ink);line([[x-6,69],[x-1,61]],2,cream)}
      line([[67,64],[83,64]],3,ink)
    }else if(i===5){
      oval(54,69,15,17,ink);oval(96,69,15,17,ink)
      sticker([[72,84],[75,78],[79,84]],ink)
    }else {
      eye(55,14+i%3)
      if(i===0||i===3)line([[89,70],[96,64],[104,70]],3,ink)
      else eye(95,i===9?9:15)
    }
    if(i===2||i===8)oval(74,96,7,10,ink)
    else if(i===5){
      line([[58,96],[92,96]],2,ink)
      for(const x of [64,75,86])line([[x,91],[x,101]],2,ink)
    }else if(i===9)line([[59,98],[66,93],[73,98],[80,93],[87,97]],2,ink)
    else if(i===4||i===7)line([[61,95],[72,100],[83,98],[91,92]],3,ink)
    else {
      sticker([[54,89],[93,89],[84,102],[73,106],[63,103]],ink)
      oval(75,100,8,3,pink)
      line([[62,92],[85,92]],2,cream)
    }

    // Each card wears a different illustrated emblem.
    switch(i){
      case 0:
        for(const x of [66,84])for(const y of [14,32])oval(x,y,10,10,color,2)
        oval(75,23,6,6,cream,2)
        break
      case 1:
        sticker([[76,3],[53,28],[70,28],[65,46],[97,17],[81,17],[89,3]],yellow)
        break
      case 2:
        for(const [x,y,r] of [[58,21,12],[80,30,11],[96,13,8]]){
          oval(x,y,r,r,aqua,2);oval(x-3,y-3,3,3,cream)
        }
        break
      case 3:
        sticker([[51,23],[70,20],[82,11],[85,4],[94,6],[93,21],[83,34],[64,37],[51,31]],yellow)
        break
      case 4:
        sticker([[51,12],[70,21],[95,12],[95,38],[75,30],[51,38]],pink)
        oval(73,24,9,9,yellow,2)
        break
      case 5:
        sticker([[49,32],[60,15],[77,8],[92,17],[101,32]],color)
        line([[60,27],[68,19],[76,16]],2,cream)
        break
      case 6:
        for(let k=0;k<8;k++){
          const a=k*Math.PI/4
          line([[75+14*Math.cos(a),25+14*Math.sin(a)],[75+21*Math.cos(a),25+21*Math.sin(a)]],3,color)
        }
        oval(75,25,14,14,yellow,2)
        break
      case 7:
        sticker([[53,16],[48,12],[55,5],[93,5],[102,12],[96,19],[96,38],[53,38]],color)
        line([[62,25],[86,25]],7,cream);line([[71,25],[78,25]],5,yellow)
        break
      case 8:
        sticker([[58,27],[58,15],[71,14],[88,5],[100,5],[94,21],[85,28],[84,40],[74,35]],pink)
        oval(80,19,6,6,aqua,2)
        sticker([[54,25],[66,32],[46,40]],yellow)
        break
      case 9:
        line([[55,17],[64,26],[80,27],[96,19]],12,ink)
        line([[55,17],[64,26],[80,27],[96,19]],9,color)
        for(const [x,y] of [[55,15],[69,28],[83,24],[94,19]])oval(x,y,2,2,0x419642)
    }
  }
}
