import { validCode } from '../core/net/room'

// Preserve TV proportions and a usable mobile viewport even on a small laptop.
// Resizing never reparents an iframe, which would drop its PeerJS connection.
function fit(frame:HTMLIFrameElement, tv=false) {
  const box=frame.parentElement!
  new ResizeObserver(([{contentRect:{width,height}}])=>{
    if (!width || !height) return
    const scale=tv ? width/1280 : Math.min(1,width/360)
    frame.style.width=(tv ? 1280 : width/scale)+'px'
    frame.style.height=(tv ? 720 : height/scale)+'px'
    frame.style.transform='scale('+scale+')'
  }).observe(box)
}

function practice() {
  const main=document.querySelector('main')!
  const tv=document.querySelector<HTMLIFrameElement>('#tv')!
  const nav=document.querySelector('nav')!
  const phones=document.querySelector('#phones')!
  const all=nav.querySelector('button')!
  const guide=document.querySelector('#guide')!
  const intro=guide.textContent
  let code=''

  function show(id:string) {
    main.classList.toggle('focus',id!=='all')
    for (const button of nav.querySelectorAll('button'))
      button.setAttribute('aria-pressed',String(button.dataset.focus===id))
    for (const panel of phones.querySelectorAll('article')) {
      panel.hidden=id!=='all' && panel.dataset.phone!==id
      panel.querySelector('small')!.textContent=id==='all'?'Enlarge ↗':'Show all'
    }
  }
  all.onclick=()=>show('all')
  const frames=Array.from({length:4},(_,i)=>{
    const id=String(i+1), title='Phone '+id
    const quick=document.createElement('button')
    quick.dataset.focus=id
    quick.textContent=id
    quick.setAttribute('aria-label','Show '+title)
    quick.onclick=()=>show(id)
    nav.append(quick)
    const panel=document.createElement('article')
    panel.dataset.phone=id
    const toggle=document.createElement('button')
    toggle.append(title,document.createElement('small'))
    toggle.onclick=()=>show(main.classList.contains('focus')?'all':id)
    const box=document.createElement('div')
    const frame=document.createElement('iframe')
    frame.title=title
    frame.id='phone'+id
    frame.src='./phone.html?practice='+id
    box.append(frame)
    panel.append(toggle,box)
    phones.append(panel)
    fit(frame)
    return frame
  })
  show('all')
  window.addEventListener('message',({origin,source,data})=>{
    if (origin!==location.origin || source!==tv.contentWindow || data?.type!=='party-room') return
    const next=data.code
    if (typeof next!=='string' || (next!=='' && !validCode(next)) || next===code) return
    code=next
    document.querySelector('#room')!.textContent=code?'Room '+code:'No room yet'
    guide.textContent=code
      ? 'Pick a different character on each phone. The first one in can start the round, or use the TV. Then switch between phones using the numbered buttons.'
      : intro
    for (const frame of frames) {
      const url=new URL(frame.src)
      url.hash=code
      frame.contentWindow!.location.replace(url.href)
    }
    show('all')
  })
  main.hidden=false
  fit(tv,true)
  tv.src='./?practice'
}

if (location.protocol==='http:' && location.hostname==='localhost' && window===window.top) practice()
else {
  document.querySelector<HTMLElement>('#notice')!.hidden=false
  document.querySelector<HTMLElement>('#room')!.hidden=true
}
