import { useLayoutEffect, useRef } from 'preact/hooks'
import { menu, useFrame } from '../../core/menu/menu'
import { px, Star } from '../../core/menu/parts'
import { preferences } from '../../core/preferences'

const art = (name:string) => 'src/art/room/'+name
/** Width and height of each prop. The picture they stand in is 1672 x 941. */
const sizes = {
  brand:[732,533],sofa:[899,360],cushion:[215,165],snacks:[149,171],mascot:[600,524],'flash-lines':[120,112],popcorn:[52,52]
} satisfies Record<string,[number,number]>
type Prop = keyof typeof sizes
export const roomArt = [art('backdrop.webp'),...Object.keys(sizes).map(name => art(name+'.webp'))]

/** A moving part, by the point that stays in place when it turns or stretches. */
type Move = { x?:number; y?:number; angle?:number; scale?:number|[number,number]; alpha?:number }
const stars = [[802,104,29],[1440,356,24],[762,288,19],[933,60,15]]

export function LivingRoom() {
  const parts = useRef<Record<string,HTMLElement|SVGElement|null>>({}), room = useRef<HTMLDivElement>(null)
  const time = useRef({ms:0,phase:0})
  const {motion} = preferences

  function move(name:string,{x=0,y=0,angle=0,scale=1,alpha=1}:Move) {
    const {style} = parts.current[name]!, [sx,sy] = typeof scale === 'number' ? [scale,scale] : scale
    style.transform = `translate(${px(x)},${px(y)}) rotate(${angle}deg) scale(${sx},${sy})`
    style.opacity = String(alpha)
  }
  function draw() {
    const t = motion ? time.current.ms/1000 : 0, phase = (t/2.35+.5)%1
    if (phase < time.current.phase) pop(room.current!)
    time.current.phase = phase
    const height = 4*phase*(1-phase), landing = Math.max(0,1-height*4)
    const rebound = Math.max(0,1-phase*6), hop = 4*rebound*(1-rebound)
    move('player',{y:(1-height)*177,angle:Math.sin(t*2.674)*3.6,scale:[1+.055*landing,1-.085*landing]})
    move('sofa',{scale:[1+.009*landing,1-.039*landing]})
    move('shadow',{y:7*landing,alpha:.12+.16*(1-height),scale:1-.38*height})
    move('impact',{y:-24*hop,angle:26,scale:1.15+hop*.35,alpha:hop})
    move('cushion',{y:7*landing-21*hop,angle:-7*hop})
    move('snacks',{y:7*landing-14*hop,angle:6*hop})
    move('brand',{y:-3*Math.sin(t*2.674)})
    const flash = Math.max(0,1-Math.abs((t+.2)%4.7-.42)*6)
    move('signal',{scale:.76+flash*.13,alpha:motion ? .75+flash*.25 : 1})
    move('shine',{angle:t*80,scale:.1+flash*1.25,alpha:motion ? flash : 0})
    stars.forEach((_,i) => {
      const glint = (.5+.5*Math.sin(t*3.7+i*1.7))**2
      move('star'+i,{angle:11+glint*30,scale:.2+glint*.85,alpha:motion ? .15+.85*glint : 0})
    })
  }
  useLayoutEffect(() => {
    draw()
    // Popcorn that is still in the air would keep flying.
    if (!motion) room.current!.querySelectorAll('.kernel').forEach(kernel => kernel.remove())
  },[motion])
  useFrame(ms => { time.current.ms += Math.min(ms,65); draw() },motion && !menu.panelOpen)

  const part = (name:string) => (el:HTMLElement|SVGElement|null) => { parts.current[name] = el }
  /** A picture that turns around x and y: its middle, or the middle of its foot. */
  const prop = (name:string,x:number,y:number,foot=true,image:Prop=name as Prop) => {
    const [w,h] = sizes[image]
    return <img ref={part(name)} src={art(image+'.webp')} alt="" style={{left:px(x-w/2),top:px(foot ? y-h : y-h/2),width:px(w),transformOrigin:foot ? '50% 100%' : '50% 50%'}}/>
  }
  const shade = (x:number,y:number,w:number,h:number) => ({left:px(x-w/2),top:px(y-h/2),width:px(w),height:px(h)})
  const twinkle = (name:string,x:number,y:number,size:number,color:string,thin=false) =>
    <span ref={part(name)} class="spot" style={{left:px(x),top:px(y)}}><Star at={[0,0]} size={size} color={color} thin={thin}/></span>

  return <div class="livingRoom" ref={room}>
    <img src={art('backdrop.webp')} alt=""/>
    {prop('brand',366,266.5,false)}
    <i class="shade floor" style={shade(1090,863,782,54)}/>
    {prop('sofa',1090,887)}
    {prop('cushion',793,690)}
    {prop('snacks',1382,688)}
    <i class="shade" ref={part('shadow')} style={shade(1090,710,460,45)}/>
    {prop('impact',1090,699,true,'flash-lines')}
    <div class="spot" ref={part('player')} style={{left:px(1090),top:px(307)}}>
      {prop('mascot',0,0,false)}
      {prop('signal',174,-222,false,'flash-lines')}
      {twinkle('shine',204,-193,27,'#fffeeb',true)}
    </div>
    {stars.map(([x,y,r],i) => twinkle('star'+i,x,y,r,r === 15 ? '#fffcce' : '#ffce19'))}
  </div>
}

/** Three kernels jump out of the bucket when the star lands. */
function pop(room:HTMLElement) {
  for (let i=0;i<3;i++) {
    const kernel = document.createElement('img')
    kernel.src = art('popcorn.webp')
    kernel.className = 'kernel'
    room.append(kernel)
    const across = Math.random()*180-90, up = 480+Math.random()*95, life = .92
    const frames = Array.from({length:13},(_,n) => {
      const part = n/12, t = part*life
      return {transform:`translate(${px(across*t)},${px(-up*t+575*t*t)}) rotate(${230*part}deg) scale(${.85-.7*part})`}
    })
    kernel.animate(frames,life*1000).finished.finally(() => kernel.remove())
  }
}
