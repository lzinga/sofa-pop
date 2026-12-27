/**
 * Preserves TV proportions and a usable phone screen, even on a small laptop.
 * Resizing never reparents an iframe, which would drop its PeerJS connection.
 */
export function fit(frame:HTMLIFrameElement, tv=false) {
  const box=frame.parentElement!
  new ResizeObserver(([{contentRect:{width,height}}])=>{
    if (!width || !height) return
    const scale=tv ? width/1280 : Math.min(1,width/360)
    frame.style.width=(tv ? 1280 : width/scale)+'px'
    frame.style.height=(tv ? 720 : height/scale)+'px'
    frame.style.transform='scale('+scale+')'
  }).observe(box)
}
