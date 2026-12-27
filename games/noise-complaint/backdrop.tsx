/** The block at night. The neighbours are having a party, and they are not alone. */
export const Backdrop = () => <>
  <div class="moon"/>
  {[[28,12,0],[52,20,-34]].map(([x,y,wait]) => <i class="cloud" style={{'--rest':x+'cqw',top:y+'cqh','--wait':wait-20+'s'}}/>)}
  <i class="street"/>
  {houses.map(({side,flats}) => <div class={'house '+side}>
    {flats.map(([column,floor,kind],i) => <div class={'flat '+(kind ? 'party' : '')} style={{'--x':column,'--y':floor,'--i':i,'--tint':tints[(i+floor) % 3]}}>
      {kind ? <Neighbour kind={kind}/> : null}
    </div>)}
  </div>)}
  <div class="bass">{Array.from({length:18},(_,i) => <i style={{'--i':i,'--pace':.42+(i*7 % 5)*.09+'s','--rest':.25+(i*5 % 7)*.1}}/>)}</div>
</>

const tints = ['#ffd86a','#ff7bac','#4fd8e8']
/** Column, floor and who lives there. Without anybody it is only a light that goes on and off. */
const houses:{side:string; flats:number[][]}[] = [
  {side:'left',flats:[[0,0,1],[2,1,0],[1,2,2],[0,3,0],[2,4,3],[1,5,0]]},
  {side:'right',flats:[[2,0,0],[1,1,3],[0,2,0],[2,3,1],[1,4,0],[0,5,2]]}
]
const Neighbour = ({kind}:{kind:number}) => <svg class="neighbour" viewBox="0 0 60 60">
  {kind === 1 && <path d="M14 26 8 6 24 18ZM46 26 52 6 36 18Z"/>}
  {kind === 2 && <path d="M28 20V6H32V20Z"/>}{kind === 2 && <circle cx="30" cy="6" r="5"/>}
  {kind === 3 && <path d="M12 24 16 8 24 18 30 5 36 18 44 8 48 24Z"/>}
  <path d="M10 62V34C10 10 50 10 50 34V62Z"/><path class="arms" d="M11 44-2 26M49 44 62 26"/>
  <g class="grin">{kind === 2 ? <circle cx="30" cy="33" r="8"/> : <><circle cx="22" cy="32" r="4.5"/><circle cx="38" cy="32" r="4.5"/></>}<path d="M21 45H39C38 54 22 54 21 45Z"/></g>
</svg>
