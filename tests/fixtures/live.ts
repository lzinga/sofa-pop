// Loaded only in the test browser. Borrow a shelf slot and cast without shipping another game.
import { game } from '../../games/noise-complaint/game'

delete game.round
delete game.rounds
delete game.scoring
game.minPlayers=2
game.live={
  tv({scene,players,read}){
    const output=document.createElement('output')
    output.id='inputs'
    document.body.append(output)
    const dots=players.map((_,i)=>scene.add.circle(800,330+i*200,60,i?0xffaa11:0x11aaff))
    scene.panel.add(dots)
    const update=()=>{
      const inputs=players.map(p=>read(p.number))
      dots.forEach((dot,i)=>dot.x=800+400*(inputs[i][0]??0))
      output.textContent=JSON.stringify(inputs)
    }
    scene.events.on('update',update)
    return ()=>{
      scene.events.off('update',update)
      output.remove()
    }
  },
  phone(root,seat,set){
    const button=document.createElement('button')
    button.textContent='Move '+seat
    button.onpointerdown=()=>set(seat===1?-1:1,0)
    button.onpointerup=()=>set()
    root.append(button)
    return ()=>button.remove()
  }
}
