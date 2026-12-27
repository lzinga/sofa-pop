/**
 * Deal every card once in a random order, then shuffle again.
 * A new shuffle never opens with the card that was dealt last.
 */
export function deck<T>(cards:readonly T[], random:()=>number=Math.random):()=>T {
  let pile:T[]=[], last:T|undefined
  return ()=>{
    if(!pile.length){
      pile=[...cards]
      for(let i=pile.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1))
        ;[pile[i],pile[j]]=[pile[j],pile[i]]
      }
      // Cards leave from the end of the pile.
      if(pile.length>1 && pile[pile.length-1]===last) pile.unshift(pile.pop()!)
    }
    return last=pile.pop()!
  }
}

export function shuffle<T>(cards:readonly T[], random:()=>number=Math.random):T[] {
  const next=deck(cards,random)
  return cards.map(next)
}
