// Loaded first. The same link deals the same cards, so a screen stays put while its styles change.
let state=Number(new URLSearchParams(location.search).get('seed')) || 1
Math.random=()=>{
  state=state+0x6d2b79f5|0
  let t=Math.imul(state^state>>>15,1|state)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
}
