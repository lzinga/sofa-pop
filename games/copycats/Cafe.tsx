import { px } from '../../core/menu/parts'

/** The trim of the café around the lobby: lamps, paw prints and dishes, the same on both sides. */
export const Cafe = () => <div class="cafe" aria-hidden="true">{[1,-1].map(side => <Side side={side}/>)}</div>

function Side({side}:{side:number}) {
  /** Something at x and y on the left, or mirrored on the right. */
  const at = (x:number,y:number,more='') => ({left:px(side > 0 ? x : 1600-x),top:px(y),transform:'scaleX('+side+')'+more})
  return <>
    <Lamp style={{...at(403,0),'--side':side}}/>
    {[[329,45],[477,35]].map(([x,y]) => <svg viewBox="0 0 1 1" class="bulb" style={at(x,0)}>
      <path d={'M0-4V'+y}/><circle class="glow" cy={y} r="23"/><circle cy={y} r="9"/><circle class="shine" cx="-3" cy={y-3} r="3"/>
    </svg>)}
    {Array.from({length:8},(_,i) => {
      const step = i % 2 ? 1 : -1
      return <Paw class="wall" style={at(32+step*9,195+i*77,` rotate(${step*21+9}deg)`)}/>
    })}
    <Dish style={at(124,845)}/>
    {[0,1,2].map(i => <Paw class="floor" style={at(218+i*52,845+(i % 2 ? 10 : -7),' rotate(73deg)')}/>)}
  </>
}
type Style = {style:Record<string,string|number>}

/** A fish on a cord. It swings from the ceiling. */
const Lamp = ({style}:Style) => <svg viewBox="0 0 1 1" class="lamp" style={style}>
  <path d="M0-5V83"/>
  <circle class="glow" cy="83" r="48"/><circle class="glow" cy="83" r="34"/>
  <rect class="ink" x="-8" y="60" width="16" height="16" rx="5"/>
  <path class="fish" d="M-17 83-40 69V97Z"/><ellipse class="fish" cy="83" rx="27" ry="17"/>
  <circle class="ink" cx="14" cy="81" r="3.8"/>
  <path class="shine" d="M-11 76-16 87M-2 76-7 87"/>
</svg>

const Paw = ({class:name,style}:Style & {class:string}) => <svg viewBox="0 0 1 1" class={'paw '+name} style={style}>
  <ellipse cy="6" rx="11" ry="7.5"/><circle cx="-6" cy="8" r="6"/><circle cx="6" cy="8" r="6"/>
  {[-1,1].map(side => <><ellipse cx={side*5} cy="-10" rx="4" ry="5.5"/><ellipse cx={side*13} cy="-4" rx="3.5" ry="5"/></>)}
</svg>

const Dish = ({style}:Style) => <svg viewBox="0 0 1 1" class="dish" style={style}>
  <ellipse class="shadow" cy="26" rx="67.5" ry="8"/>
  <rect class="ink" x="-58" y="-8" width="116" height="35" rx="12"/><rect class="bowl" x="-53" y="-6" width="106" height="28" rx="9"/>
  <rect class="ink" x="-64" y="-17" width="128" height="16" rx="8"/>
  {[[-20,-23],[17,-23],[-39,-17],[0,-19],[36,-17]].map(([x,y]) => <>
    <circle class="ink" cx={x} cy={y} r="13"/><circle class="food" cx={x} cy={y} r="9"/><circle class="crumb" cx={x+2} cy={y-2} r="2"/>
  </>)}
  <rect class="paper" x="-59" y="-13" width="118" height="8" rx="4"/>
  <path class="paper" d="M-9 10-18 4V16Z"/><ellipse class="paper" cx="1" cy="10" rx="11.5" ry="6.5"/><circle class="ink" cx="6" cy="9" r="1.8"/>
</svg>
