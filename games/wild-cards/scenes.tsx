import { Hit, px, Star } from '../../core/menu/parts'
import { entrance } from '../../src/sound'
import { gamePages } from '../../src/quickGame'
import { title, table } from './audio/music'
import { buttons, effects } from './audio/cues'
import { game } from './game'

const picture='games/wild-cards/art/title.webp'
const glints:[number,number][]=[[794,88],[948,264],[1381,142],[157,533],[498,533],[1284,808]]

export const tv=gamePages(game,{
  colors:['#801b67','#230f38'],sound:{title,lobby:table,buttons,effects},
  // The buttons are part of the illustration. menu.scss puts real ones over them.
  title:{files:[picture],view:({play,rules,leave})=><>
    <img src={picture} alt=""/>
    <div class="painted">
      <div class="marquee" aria-hidden="true">
        {Array.from({length:11},(_,i)=>[528,679].map(y=>
          <span style={{left:px(127+i*40),top:px(y),'--lamp':i}}/>))}
      </div>
      <Hit class="play" label="Play" tone="launch" onClick={play}/>
      <Hit class="rules" label="How to play" onClick={rules}/>
      <Hit class="back" label="Back to shelf" tone="back" onClick={leave}/>
      {glints.map(([x,y],i)=><i style={{left:px(x),top:px(y),'--i':i}}><Star at={[0,0]} size={27} color="#fffdd1" thin/></i>)}
    </div>
  </>},
  lobby:{poses:{cheer:{y:-46,angle:18,scaleX:.12}},picker:'Pick a card',joined:actor=>entrance(game,game.cast[actor])}
})
