import { games } from './catalog'
import { voicePacks } from './recordings'
import { previews } from './tracks'

declare const __STUDIO_CLIPS__:string[]
type Clip={url:string; game:string; type:string; event:string; title:string; seconds?:number; take?:string}
const names=new Map([['src','Sofa Pop'],...games.map(g=>['games/'+g.id,g.title] as [string,string])])
const words=(s:string)=>s.replace(/-/g,' ').replace(/^./,c=>c.toUpperCase())

function recordings(){
  const clips:Clip[]=[]
  const known=new Set<string>()
  for(const [game,lines] of Object.entries(voicePacks)){
    const prefix=game==='src'?'shared':game.split('/')[1]
    for(const line of lines){
      const url=game+'/audio/ui/'+line.id+'.mp3'
      if('text' in line)continue
      known.add(url)
      const key=line.id.slice(prefix.length+1)
      const prompt=key.startsWith('prompt-')
      const event=prompt?'Question':words(/^(countdown-\d+|rules-step-\d+)$/.test(key)?key:key.replace(/-\d+$/,''))
      const title='script' in line?String(line.script):words(key.replace(/^prompt-/,''))
      clips.push({url,game,type:prompt?'Prompts':'Hosts',event,title,seconds:line.seconds})
    }
  }
  for(const url of __STUDIO_CLIPS__){
    if(known.has(url))continue
    const [game,file]=url.split('/audio/ui/')
    const id=file.replace(/\.[^.]+$/,'')
    const sample=previews[game.split('/')[1]]?.samples?.find(s=>s.id===id)
    clips.push({url,game,type:sample?'Stories':'Effects',event:sample?words(sample.kind):id.startsWith('sent-')?'Answer in':'Effect',
      title:sample?.name??words(id)})
  }
  for(const g of games)for(const actor of g.cast){
    const game='games/'+g.id
    clips.push({game,type:'Joins',event:'Original entrance',title:actor.name,url:game+'/audio/joins/'+actor.id+'.wav'})
  }
  const order='lobby welcome|joined|ready|waiting|returned|rules intro|rules step 1|rules step 2|rules step 3|rules step 4|round one|round two|round three|round four|phones open|countdown 10|countdown 5|all in|reveal|votes open|votes in|final winner|rematch'.split('|')
  const rank=(c:Clip)=>{const i=order.indexOf(c.event.toLowerCase());return i<0?order.length:i}
  const groups=new Map<string,Clip[]>()
  for(const c of clips)if(c.type==='Hosts'||c.event==='Answer in'){
    const key=c.game+'/'+c.event
    if(!groups.has(key))groups.set(key,[])
    groups.get(key)!.push(c)
  }
  for(const group of groups.values())if(group.length>1)group.forEach((c,i)=>c.take=(i+1)+'/'+group.length)
  const types=['Hosts','Prompts','Effects','Stories','Joins']
  return clips.sort((a,b)=>types.indexOf(a.type)-types.indexOf(b.type)||rank(a)-rank(b)||a.event.localeCompare(b.event)||a.game.localeCompare(b.game))
}

export function library(beforePlay:()=>void){
  const get=(id:string)=>document.getElementById(id)!
  const select=(id:string)=>get(id) as HTMLSelectElement
  const button=(id:string)=>get(id) as HTMLButtonElement
  const game=select('collection'),type=select('category'),search=get('find') as HTMLInputElement
  const list=get('queue'),now=get('now'),listen=button('listen'),volume=get('volume') as HTMLInputElement
  for(const [id,title] of names)game.add(new Option(title,id))
  const clips=recordings(),audio=new Audio()
  const key='sofa-studio-stars'
  let stars=new Set<string>()
  try{stars=new Set(JSON.parse(localStorage.getItem(key)??'[]'))}catch{}
  let visible:Clip[]=[],index=-1,auto=false,paused=false,timer=0
  const updateVolume=()=>{audio.volume=Number(volume.value)/100}
  volume.addEventListener('input',updateVolume)
  updateVolume()
  function controls(){
    button('prev').disabled=index<=0
    button('nextClip').disabled=index>=visible.length-1
    button('repeatClip').disabled=index<0
    listen.disabled=!visible.length
    listen.textContent=auto?'Pause list':paused?'Resume':index>=0&&index<visible.length-1?'Continue':'Play list'
  }
  function stop(){
    clearTimeout(timer)
    audio.pause()
    paused=false
    auto=false
    controls()
  }
  function play(i:number,sequence=false){
    if(!visible[i])return
    stop()
    beforePlay()
    index=i
    auto=sequence
    controls()
    const c=visible[i]
    list.querySelector('.current')?.classList.remove('current')
    const row=list.children[i] as HTMLElement
    row.classList.add('current')
    const offset=row.getBoundingClientRect().top-list.getBoundingClientRect().top
    if(offset<0||offset+row.offsetHeight>list.clientHeight)list.scrollTop+=offset-list.clientHeight/3
    now.textContent=(i+1)+' / '+visible.length+' · '+names.get(c.game)+' · '+c.title
    audio.src=c.url
    start(c)
  }
  function start(c:Clip){
    void audio.play().catch(error=>{
      if(error.name==='AbortError'||visible[index]!==c)return
      stop()
      now.textContent='Could not play '+c.title+'. Try Next.'
    })
  }
  audio.onended=()=>{
    if(auto&&index+1<visible.length)timer=window.setTimeout(()=>play(index+1,true),350)
    else stop()
  }
  listen.onclick=()=>{
    if(auto){
      stop()
      paused=!audio.ended
      controls()
      return
    }
    if(paused){
      paused=false
      auto=true
      controls()
      start(visible[index])
      return
    }
    play(index+1<visible.length?index+1:0,true)
  }
  button('halt').onclick=stop
  button('prev').onclick=()=>play(index-1,auto)
  button('nextClip').onclick=()=>play(index+1,auto)
  button('repeatClip').onclick=()=>play(index,auto)
  const on=(id:string)=>get(id).getAttribute('aria-pressed')==='true'
  function render(){
    stop()
    index=-1
    const terms=search.value.toLowerCase().trim().split(/\s+/)
    visible=clips.filter(c=>{
      if(game.value&&c.game!==game.value||type.value&&c.type!==type.value)return false
      if(on('variants')&&!c.take||on('stars')&&!stars.has(c.url))return false
      const text=[names.get(c.game),c.title,c.event,c.url].join(' ').toLowerCase()
      return terms.every(q=>text.includes(q))
    })
    get('total').textContent=visible.length+' clips'
    now.textContent=visible.length?'Choose a recording or play the list.':'No matches. Try clearing a filter.'
    controls()
    list.replaceChildren(...visible.map((c,i)=>{
      const row=document.createElement('div'),line=document.createElement('button'),label=document.createElement('span')
      row.className='clip'
      line.className='line'
      label.textContent=names.get(c.game)+' · '+c.event+(c.take?' · '+c.take:'')
      line.append(label,'▶  '+c.title)
      line.onclick=()=>play(i)
      row.append(line)
      if(c.seconds){
        const time=document.createElement('time')
        time.textContent=c.seconds.toFixed(1)+'s'
        row.append(time)
      }
      const star=document.createElement('button')
      star.className='star'
      star.setAttribute('aria-label','Star '+c.title)
      function mark(){
        star.textContent=stars.has(c.url)?'★':'☆'
        star.setAttribute('aria-pressed',String(stars.has(c.url)))
      }
      mark()
      star.onclick=()=>{
        if(stars.has(c.url))stars.delete(c.url)
        else stars.add(c.url)
        try{localStorage.setItem(key,JSON.stringify([...stars]))}catch{now.textContent='Stars are temporary in this browser.'}
        if(on('stars'))render()
        else mark()
      }
      row.append(star)
      return row
    }))
    list.scrollTop=0
  }
  for(const id of ['variants','stars'])button(id).onclick=()=>{
    get(id).setAttribute('aria-pressed',String(!on(id)))
    render()
  }
  game.onchange=type.onchange=search.oninput=render
  render()
  addEventListener('pagehide',stop)
  return stop
}
