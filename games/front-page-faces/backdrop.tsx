/** The night shift: papers race through the press and the cameras never stop. */
export const Backdrop = () => <>
  <i class="burst"/>
  {[-6,37,80].map((y,i) => <div class={i % 2 ? 'belt back' : 'belt'} style={{top:y+'cqh','--i':i}}><i/></div>)}
  {sheets.map(([x,wait,turn],i) => <div class="falling" style={{left:x+'cqw','--wait':wait+'s','--turn':turn+'deg','--rest':(i*37+11) % 84+'cqh'}}><Sheet/></div>)}
  {flashes.map(([x,y],i) => <i class="flash" style={{left:x+'cqw',top:y+'cqh','--i':i}}/>)}
  <i class="dots"/>
</>

/** From the left, seconds into the fall, and how far it turns. */
const sheets = [[5,0,300],[92,-5,-260],[17,-9,-340],[80,-13,280],[97,-15,220]]
const flashes = [[7,16],[94,26],[4,72],[95,82],[50,5]]

const Sheet = () => <svg class="sheet" viewBox="0 0 60 78">
  <path class="paper" d="M2 2H58V76H2Z"/><path class="ink" d="M8 8H52V15H8ZM8 20H34V44H8Z"/>
  <path class="text" d="M39 22H52M39 28H52M39 34H52M39 40H48M8 51H52M8 57H52M8 63H52M8 69H36"/>
</svg>
