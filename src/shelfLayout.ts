/** Games on one page of the shelf. */
export const perPage=8
export const tile={width:344,height:256}

/** Tile centers in stage units: up to four in a row, the longer row on top. */
export function shelfSpots(count:number):{ x:number; y:number }[] {
  const columns=count>4?Math.ceil(count/2):count
  return Array.from({length:count},(_,i)=>{
    const row=Math.floor(i/columns), wide=row?count-columns:columns
    return {x:800+(i%columns-(wide-1)/2)*388,y:count>4?290+row*286:430}
  })
}
