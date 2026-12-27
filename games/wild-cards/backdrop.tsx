/** The revue: two spotlights, chasing bulbs, and a deck that will not stay on the table. */
export const Backdrop = () => <>
  <i class="turning"/>
  {['left','right'].map(side => <i class={'beam '+side}/>)}
  {deck.map(([x,wait,size],i) => <div class="flyer" style={{left:x+'cqw','--wait':wait+'s','--size':size,'--rest':(i*29+8) % 86+'cqh','--lean':(i % 2 ? 1 : -1)*(8+i*3)+'deg'}}>
    <div class={i % 2 ? 'card teal' : 'card'}><svg viewBox="-20 -20 40 40"><path d={signs[i % signs.length]}/></svg></div>
  </div>)}
  {['top','bottom'].map(edge => <div class={'bulbs '+edge}><i/><i/></div>)}
</>

/** From the left, seconds into the flight, and size. */
const deck = [[5,0,1],[94,-6,1.1],[15,-13,.75],[84,-17,.8],[3,-20,.85],[97,-11,.7],[40,-9,.55],[63,-21,.6]]
/** A bolt, a star, an eye, a heart and a diamond. */
const signs = [
  'M4-18-12 3H-1L-5 18 12-4H1Z','M0-17 5-6 17-5 8 3 11 15 0 9-11 15-8 3-17-5-5-6Z','M-18 0Q0-19 18 0 0 19-18 0ZM0-6A6 6 0 1 0 1-6Z',
  'M0 16C-24-2-14-18 0-7 14-18 24-2 0 16Z','M0-18 13 0 0 18-13 0Z'
]
