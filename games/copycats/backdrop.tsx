/** The café after closing time. Somebody is still awake. */
export const Backdrop = () => <>
  {[18,50,82].map((x,i) => <i class="light" style={{left:x+'cqw','--i':i}}/>)}
  {eyes.map(([x,y,size],i) => <div class="eyes" style={{left:x+'cqw',top:y+'cqh','--size':size,'--i':i}}><i/><i/></div>)}
  {trails.map(([x,y,turn],n) => <div class="trail" style={{left:x+'cqw',top:y+'cqh',rotate:turn+'deg'}}>
    {Array.from({length:7},(_,i) => <Paw at={i} wait={i+n*8}/>)}
  </div>)}
  <i class="ground"/>
  <div class="prowler"><div class="turn"><Cat/></div></div>
</>

const eyes = [[4,24,1],[95,38,.8],[2.5,60,.7],[97,72,1],[30,11,.65],[72,12,.7]]
/** Where a trail starts, and which way it leads. */
const trails = [[9,88,24],[88,90,-20]]

const Paw = ({at,wait}:{at:number; wait:number}) => <svg class="track" viewBox="-16 -16 32 32" style={{'--at':at,'--i':wait}}>
  <ellipse cy="6" rx="10" ry="8"/><ellipse cx="-11" cy="-4" rx="3.6" ry="5"/><ellipse cx="11" cy="-4" rx="3.6" ry="5"/>
  <ellipse cx="-4.5" cy="-10" rx="3.8" ry="5.2"/><ellipse cx="4.5" cy="-10" rx="3.8" ry="5.2"/>
</svg>

const Cat = () => <div class="cat">
  <svg class="tail" viewBox="0 0 60 80"><path d="M52 74C20 74 34 34 12 26 2 22 4 8 14 8"/></svg>
  {[22,33,72,83].map((x,i) => <i class="leg" style={{left:x+'%','--i':i % 2}}/>)}
  <svg class="body" viewBox="0 0 200 110">
    <path d="M22 66C22 40 52 38 92 42 118 44 128 40 138 34L136 8 152 22H170L186 8 186 40C190 58 176 66 164 68 158 86 130 92 92 90 48 92 22 92 22 66Z"/>
    <g class="look"><ellipse cx="156" cy="40" rx="5" ry="6"/><ellipse cx="174" cy="40" rx="5" ry="6"/></g>
  </svg>
</div>
