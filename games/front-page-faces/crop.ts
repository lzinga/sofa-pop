import { side } from './warp'

type Point={x:number;y:number}
export type Crop=Point & {zoom:number}
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(x,max))
const centre=side/2

/** Coordinates in the reduced source, independent of screen rotation. */
export function framing(view:HTMLCanvasElement,controls:HTMLElement,preview:()=>void,done:()=>void){
  const ctx=view.getContext('2d')!
  const hint=document.createElement('label')
  const slider=document.createElement('input')
  slider.type='range'
  slider.min='100'
  slider.max='400'
  slider.setAttribute('aria-label','Zoom')
  hint.append('Drag to move • Pinch to zoom',slider)
  controls.append(hint)
  const row=document.createElement('div')
  controls.append(row)
  function action(label:string,run:()=>void){
    const button=document.createElement('button')
    button.type='button'
    button.textContent=label
    button.onclick=run
    row.append(button)
    return button
  }
  let photo:HTMLCanvasElement|undefined, crop:Crop={x:0,y:0,zoom:1}
  const fingers=new Map<number,Point>()
  const scale=()=>side*crop.zoom/Math.min(photo!.width,photo!.height)
  function paint(apply=false){
    const size=side/scale(), half=size/2
    crop.x=clamp(crop.x,half,photo!.width-half)
    crop.y=clamp(crop.y,half,photo!.height-half)
    ctx.drawImage(photo!,crop.x-half,crop.y-half,size,size,0,0,side,side)
    if(!apply)preview()
    slider.value=String(Math.round(crop.zoom*100))
    slider.setAttribute('aria-valuetext',slider.value+'%')
  }
  function reset(){
    crop={x:photo!.width/2,y:photo!.height/2,zoom:1}
    paint()
  }
  function move(zoom:number,x=centre,y=centre,toX=centre,toY=centre){
    const before=scale()
    crop.zoom=clamp(zoom,1,4)
    crop.x+=(x-centre)/before-(toX-centre)/scale()
    crop.y+=(y-centre)/before-(toY-centre)/scale()
    paint()
  }
  slider.oninput=()=>move(Number(slider.value)/100)
  action('Reset',reset)
  action('Decorate',()=>{paint(true);done()})
  function gesture(){
    const [a,b=a]=fingers.values()
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))}
  }
  view.onkeydown=e=>{
    if(controls.hidden)return
    const delta:Record<string,number[]>={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}
    if(!delta[e.key])return
    e.preventDefault()
    const [dx,dy]=delta[e.key]
    move(crop.zoom,centre,centre,centre+dx,centre+dy)
  }
  return {
    get active(){return !controls.hidden},
    start(source:HTMLCanvasElement,position?:Crop){
      photo=source
      controls.hidden=false
      view.tabIndex=0
      view.setAttribute('aria-label','Photo crop. Use arrow keys to move the picture.')
      if(position){crop={...position};paint()}else reset()
    },
    close(){
      controls.hidden=true
      view.removeAttribute('tabindex')
      view.setAttribute('aria-label','Your picture')
      fingers.clear()
      photo=undefined
      return crop
    },
    down(id:number,p:Point){if(fingers.size<2)fingers.set(id,p)},
    move(id:number,p:Point){
      if(!fingers.has(id))return
      const a=gesture()
      fingers.set(id,p)
      const b=gesture()
      move(crop.zoom*b.d/a.d,a.x,a.y,b.x,b.y)
    },
    up(id:number){fingers.delete(id)}
  }
}
