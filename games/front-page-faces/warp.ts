/**
 * The maths behind the photo editor, with no page or canvas, so it can be tested on its own.
 *
 * A warp is stored as one offset per pixel: where to look in the starting picture for the colour of this
 * pixel. Strokes add to the offsets and the picture is always sampled from the same start, so ten strokes
 * in a row stay as sharp as one.
 */
export const side = 480
export type Pixels = Uint8ClampedArray<ArrayBuffer>
export interface Field { x:Float32Array; y:Float32Array }
export interface Box { left:number; top:number; right:number; bottom:number } // right and bottom are exclusive
export type Brush = 'smudge'|'grow'|'shrink'|'swirl'
export type Effect = 'head'|'eyes'|'squish'|'funhouse'

const last = side-1
const spareX = new Float32Array(side*side), spareY = new Float32Array(side*side)

export const blankField = ():Field => ({x:new Float32Array(side*side),y:new Float32Array(side*side)})
export const copyField = (f:Field):Field => ({x:f.x.slice(),y:f.y.slice()})
export const whole:Box = {left:0,top:0,right:side,bottom:side}
export function join(a:Box|undefined,b:Box):Box {
  return a ? {left:Math.min(a.left,b.left),top:Math.min(a.top,b.top),
    right:Math.max(a.right,b.right),bottom:Math.max(a.bottom,b.bottom)} : b
}
function around(x:number,y:number,r:number):Box {
  const clip = (n:number) => Math.max(0,Math.min(side,n))
  return {left:clip(Math.floor(x-r)),top:clip(Math.floor(y-r)),right:clip(Math.ceil(x+r)+1),bottom:clip(Math.ceil(y+r)+1)}
}

/** Remember the old offsets of a region, so new ones can be read from them while they are replaced. */
function keep(field:Field,box:Box) {
  for (let y=box.top; y<box.bottom; y++) {
    const from = y*side+box.left, to = y*side+box.right
    spareX.set(field.x.subarray(from,to),from)
    spareY.set(field.y.subarray(from,to),from)
  }
}
/** Pixel (x,y) now shows what was at (x+ex,y+ey), wherever that came from in the starting picture. */
function chain(field:Field,x:number,y:number,ex:number,ey:number) {
  const sx = Math.max(0,Math.min(last,x+ex)), sy = Math.max(0,Math.min(last,y+ey))
  const x0 = Math.min(last-1,sx|0), y0 = Math.min(last-1,sy|0), fx = sx-x0, fy = sy-y0
  const i = y0*side+x0, a = (1-fx)*(1-fy), b = fx*(1-fy), c = (1-fx)*fy, d = fx*fy, at = y*side+x
  field.x[at] = sx-x + a*spareX[i]+b*spareX[i+1]+c*spareX[i+side]+d*spareX[i+side+1]
  field.y[at] = sy-y + a*spareY[i]+b*spareY[i+1]+c*spareY[i+side]+d*spareY[i+side+1]
}

/**
 * One touch of the brush. It fades out towards its edge and never changes anything outside radius r.
 * amount: 0 to 1 for grow and shrink, radians for swirl. Smudge moves the picture by (mx,my) instead.
 */
export function dab(field:Field,brush:Brush,cx:number,cy:number,r:number,amount:number,mx=0,my=0):Box {
  const box = around(cx,cy,r)
  if (box.right <= box.left || box.bottom <= box.top) return box
  keep(field,around(cx,cy,r+Math.abs(mx)+Math.abs(my)+2))
  for (let y=box.top; y<box.bottom; y++) for (let x=box.left; x<box.right; x++) {
    const dx = x-cx, dy = y-cy, d = (dx*dx+dy*dy)/(r*r)
    if (d >= 1) continue
    const w = (1-d)*(1-d)
    if (brush === 'smudge') chain(field,x,y,-mx*w,-my*w)
    else if (brush === 'swirl') {
      const cos = Math.cos(-amount*w), sin = Math.sin(-amount*w)
      chain(field,x,y,dx*cos-dy*sin-dx,dx*sin+dy*cos-dy)
    } else {
      const pull = (brush === 'grow' ? -amount : amount)*w
      chain(field,x,y,dx*pull,dy*pull)
    }
  }
  return box
}

/** Push the picture along a finger's path. Long jumps are split so the picture never tears. */
export function drag(field:Field,x0:number,y0:number,x1:number,y1:number,r:number):Box|undefined {
  const length = Math.hypot(x1-x0,y1-y0), steps = Math.ceil(length/(r*.3))
  let box:Box|undefined
  for (let i=1; i<=steps; i++) {
    const t = i/steps
    box = join(box,dab(field,'smudge',x0+(x1-x0)*t,y0+(y1-y0)*t,r,0,(x1-x0)/steps,(y1-y0)/steps))
  }
  return box
}

/** Whole-picture jokes. They assume a face in the middle, with its eyes a little above the centre. */
export function distort(field:Field,effect:Effect) {
  if (effect === 'eyes') {
    dab(field,'grow',side*.375,side*.45,side*.2,.78)
    dab(field,'grow',side*.625,side*.45,side*.2,.78)
    return
  }
  if (effect === 'head') {
    dab(field,'grow',side*.5,side*.36,side*.55,.5)
    dab(field,'shrink',side*.5,side*.8,side*.36,.45)
    return
  }
  keep(field,whole)
  for (let y=0; y<side; y++) for (let x=0; x<side; x++) {
    const u = x/last, v = y/last
    // Nothing moves at the very edge, so the picture keeps its frame.
    const calm = Math.min(1,16*u*(1-u)*v*(1-v)*1.6)
    if (effect === 'squish') chain(field,x,y,-(x-side/2)*.42*calm,(y-side/2)*.75*calm)
    else chain(field,x,y,Math.sin(v*Math.PI*5)*side*.07*calm,Math.sin(u*Math.PI*4)*side*.055*calm)
  }
}

/** Paint a region of the warped picture from its starting pixels. */
export function render(from:Pixels,to:Pixels,field:Field,box:Box) {
  for (let y=box.top; y<box.bottom; y++) for (let x=box.left; x<box.right; x++) {
    const at = y*side+x, dx = field.x[at], dy = field.y[at], o = at*4
    if (!dx && !dy) {
      to[o] = from[o]; to[o+1] = from[o+1]; to[o+2] = from[o+2]; to[o+3] = 255
      continue
    }
    const sx = Math.max(0,Math.min(last,x+dx)), sy = Math.max(0,Math.min(last,y+dy))
    const x0 = Math.min(last-1,sx|0), y0 = Math.min(last-1,sy|0), fx = sx-x0, fy = sy-y0
    const i = (y0*side+x0)*4, j = i+side*4
    const a = (1-fx)*(1-fy), b = fx*(1-fy), c = (1-fx)*fy, d = fx*fy
    to[o] = a*from[i]+b*from[i+4]+c*from[j]+d*from[j+4]
    to[o+1] = a*from[i+1]+b*from[i+5]+c*from[j+1]+d*from[j+5]
    to[o+2] = a*from[i+2]+b*from[i+6]+c*from[j+2]+d*from[j+6]
    to[o+3] = 255
  }
}
