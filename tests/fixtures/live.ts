// Loaded only in the test browser. Borrow a shelf slot and cast without shipping another game.
import { game } from '../../games/noise-complaint/game'

delete game.play
delete game.rounds
delete game.scoring
game.minPlayers=2
game.live={
  tv({root,players,read,frame}){
    const output=document.createElement('output')
    output.id='inputs'
    const dots=players.map((_,i)=>{
      const dot=document.createElement('i')
      dot.className='dot'
      dot.style.cssText='position:absolute;width:12rem;height:12rem;border-radius:50%;translate:-50% -50%;top:'+(37+i*22)+'%;background:'+(i?'#fa1':'#1af')
      return dot
    })
    root.append(output,...dots)
    frame(()=>{
      const inputs=players.map(p=>read(p.number))
      dots.forEach((dot,i)=>dot.style.left=50+25*(inputs[i][0]??0)+'%')
      output.textContent=JSON.stringify(inputs)
    })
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
