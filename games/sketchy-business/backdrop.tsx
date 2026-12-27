/** A drawing board full of ideas. They draw themselves, and then somebody rubs them out again. */
export const Backdrop = () => <>
  <i class="grid"/>
  {doodles.map(([x,y,size,turn,path],i) => <svg class="doodle" viewBox="0 0 100 100"
    style={{left:x+'cqw',top:y+'cqh',width:size+'cqh',rotate:turn+'deg','--i':i}}><path d={path} pathLength={1}/></svg>)}
  <div class="line">
    <svg viewBox="0 0 1000 60" preserveAspectRatio="none"><path d={wave} pathLength={1}/></svg>
    <div class="hand"><Pencil/></div>
  </div>
</>

/** One smooth stroke, from the left edge to the right. */
const wave = 'M0 30'+Array.from({length:20},(_,i) => `Q${i*50+25} ${i % 2 ? 54 : 6} ${i*50+50} 30`).join('')

/** Its middle, size and angle, and one stroke that the pencil could draw without stopping. */
const doodles:[number,number,number,number,string][] = [
  [7,20,20,-8,'M50 6 62 38 96 40 69 60 79 94 50 74 21 94 31 60 4 40 38 38Z'],
  [94,24,21,9,'M8 50C28 18 64 20 78 50 64 80 28 82 8 50ZM78 50 97 30V70L78 50M28 44A3 3 0 1 1 28 45'],
  [5,54,18,6,'M14 94V46L50 12 86 46V94H14M42 94V66H60V94M66 28V14H76V38'],
  [95,58,20,-6,'M50 90C10 62 4 40 14 24 26 8 44 12 50 30 56 12 74 8 86 24 96 40 90 62 50 90Z'],
  [30,10,14,10,'M50 26A24 24 0 1 0 51 26M50 4V16M50 84V96M4 50H16M84 50H96M17 17 26 26M74 74 83 83M83 17 74 26M26 74 17 83'],
  [70,9,15,-12,'M50 4C72 22 72 50 66 74H34C28 50 28 22 50 4ZM34 56 16 78 34 74M66 56 84 78 66 74M42 74 50 96 58 74M50 32A7 7 0 1 0 51 32'],
  [15,84,17,8,'M6 78C30 88 74 88 92 78 84 70 76 74 72 62 84 20 28 14 26 48 26 74 62 72 58 50 56 36 40 40 42 52M84 74 90 52M76 66 78 48'],
  [86,86,17,-9,'M10 50C10 12 90 12 90 50 80 40 70 40 63 50 56 40 44 40 37 50 30 40 20 40 10 50M50 42V80C50 96 32 96 32 82']
]

const Pencil = () => <svg class="pencil" viewBox="0 0 40 170">
  <path class="lead" d="M20 170 14 150H26Z"/><path class="wood" d="M4 118 14 152H26L36 118Z"/>
  <path class="paint" d="M4 28H36V120L28 114 20 120 12 114 4 120Z"/><path class="tin" d="M4 18H36V30H4Z"/><path class="rubber" d="M4 18V8Q4 0 12 0H28Q36 0 36 8V18Z"/>
</svg>
