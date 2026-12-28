import { articles, jobs } from '../games/front-page-faces/articles'
import assert from 'node:assert/strict'
import test from 'node:test'
import { StepRound } from '../core/StepRound'
import { masks, valid, type FrontPage } from '../games/front-page-faces/entry'
import { printLine, smallPrint } from '../games/front-page-faces/papers'
import { photoLimit } from '../games/front-page-faces/picture'
import { prompts } from '../games/front-page-faces/prompts'
import { captionText } from '../games/front-page-faces/quote'
import { dealPrompt, round } from '../games/front-page-faces/round'
import { blankField, copyField, dab, distort, drag, render, side, whole, type Box, type Brush, type Effect, type Pixels } from '../games/front-page-faces/warp'

// The smallest JPEG frame that declares a size. No real photo needed.
function jpeg(width=side,height=side,padding=0) {
  const word=(n:number)=>[n>>8,n&255]
  return 'data:image/jpeg;base64,'+Buffer.from([
    255,0xd8,255,0xe0,...word(4),0,0,
    255,0xc0,...word(11),8,...word(height),...word(width),1,1,17,0,...Array(padding).fill(7),255,0xd9
  ]).toString('base64')
}
const ok=(answer:unknown,edition=1)=>valid(answer,{question:'',edition})
const family='👩‍👩‍👧‍👦'

test('plain faces and edited pictures are valid, with or without a quote',()=>{
  for(const face of ['🤩',jpeg()]) {
    assert.ok(ok({face}))
    assert.ok(ok({face,quote:'I was framed!'}))
  }
  assert.ok(ok({face:'🤩',quote:family.repeat(18)}))
  for(const face of ['','Hello','duchess',jpeg(4000,side),jpeg(side,240),jpeg(240,240),jpeg()+' ',7,null,undefined,
    'data:image/svg+xml;base64,PHN2Zz4=',jpeg().replace('jpeg','png')])
    assert.ok(!ok({face}),String(face).slice(0,40))
  for(const bad of [null,'🤩',{},{face:jpeg(),quote:'x'.repeat(33000)},{face:'🤩',quote:7}]) assert.ok(!ok(bad))
})

test('the biggest picture with the longest quote still fits one answer',()=>{
  const face=jpeg(side,side,photoLimit*3/4-60)
  assert.ok(face.length<=photoLimit && face.length>photoLimit-80)
  const answer:FrontPage={face,quote:family.repeat(29),from:3}
  assert.ok(ok(answer,4))
  assert.ok(JSON.stringify(answer).length<65536)
  assert.ok(!ok({face:jpeg(side,side,photoLimit)}))
})

test('captions are short, tidy and free of network addresses',()=>{
  const address=[10,20,30,40].join('.')
  assert.equal(captionText('  No \n comment. '),'No comment.')
  assert.equal(captionText('W'.repeat(40)),'W'.repeat(40))
  assert.equal(captionText('W'.repeat(41)),null)
  assert.equal(captionText('Visit '+address),null)
  assert.equal(captionText(42),null)
  // The TV only takes the tidy form, so a modified phone cannot skip the cleaning.
  for(const quote of ['','  padded ','two\nlines','at '+address,'\u202Ebackwards','W'.repeat(41),'e'+'\u0301'.repeat(400)])
    assert.ok(!ok({face:'🤩',quote}),quote.slice(0,20))
})

test('every prompt runs once before any repeats, and none run back to back',()=>{
  assert.ok(prompts.length>=40 && masks.size===12)
  assert.equal(new Set(prompts).size,prompts.length)
  assert.ok(prompts.every(h=>h.length<=64))
  let last=''
  for(let pass=0;pass<3;pass++) {
    const run=prompts.map(()=>dealPrompt())
    assert.equal(new Set(run).size,prompts.length)
    assert.notEqual(run[0],last)
    last=run.at(-1)!
  }
  // The phone needs to know the last round of each match, rematches included.
  const seats=[1,2,3].map(number=>({number,i:number-1,name:'P'+number,online:true,local:false}))
  for(let n=1;n<=8;n++) {
    const r=new StepRound(round,seats,n), edition=(n-1)%4+1
    assert.deepEqual(r.view(1).step!.prompt,{question:r.rules.title,edition})
    assert.equal(/Last edition/.test(r.rules.brief.join()),edition===4)
    assert.ok([...r.rules.brief,...r.rules.recap!].every(line=>line.length<=95))
  }
})

test('the final edition has a page per winning picture and a job for everybody',()=>{
  const seats=[1,2,3].map(number=>({number,i:number-1,name:'P'+number,online:true,local:false})), {keep,pages}=round.credits!
  const play=(answer:boolean)=>{
    const r=new StepRound(round,seats,1), step=()=>r.view(1).step!.index
    r.held=false
    let at='step:1:'+step()
    if(answer) for(const n of [1,2,3]) assert.equal(r.act(n,at,{face:'🤩',quote:'Quote '+n}),undefined)
    else { r.clock=()=>0; r.startTimer(); r.clock=()=>1e6; r.expire() }
    r.advance()
    r.held=false
    at='step:1:'+step()
    // Everybody but the first player votes for the first player. The cards lie in a random order.
    if(answer) for(const n of [2,3]) assert.equal(r.act(n,at,r.order.indexOf(1)),undefined)
    if(answer) assert.equal(r.act(1,at,r.order.indexOf(2)),undefined)
    else { r.clock=()=>0; r.startTimer(); r.clock=()=>1e6; r.expire() }
    r.advance()
    assert.equal(r.phase,'result')
    return keep(r)
  }
  const won=play(true), quiet=play(false)
  assert.deepEqual(won.winners,[{face:'🤩',quote:'Quote 1',name:'P1'}])
  assert.deepEqual(quiet.winners,[])
  const people=seats.map(({number,name})=>({seat:number,name,place:number,total:3-number,portrait:null}))
  assert.equal(pages([won,quiet,won],people).length,3)
  assert.equal(pages([quiet],people).length,1,'A match without votes still has its last page')
  assert.equal(pages([],people).length,1)
  assert.ok(articles.every(text=>text.split('{name}').length===2 && text.length<190))
  assert.ok(jobs.length>=9 && new Set(jobs).size===jobs.length)
})

test('only the last round may point back to an earlier round',()=>{
  const face=jpeg()
  for(const from of [1,2,3]) {
    assert.ok(ok({face,from},4))
    assert.ok(ok({face,from,quote:'Still me!'},4))
    for(const early of [1,2,3]) assert.ok(!ok({face,from},early))
  }
  for(const from of [0,4,9,-1,1.5,'2',null]) assert.ok(!ok({face,from},4),String(from))
})

test('ten papers print ten different short lines in every round',()=>{
  assert.ok(smallPrint.every(line=>line.length<=50))
  for(let step=1;step<=4;step++)
    assert.equal(new Set(Array.from({length:10},(_,i)=>printLine(i+1,step))).size,10)
})

// A smooth colourful picture in which every pixel is different from its neighbours.
function photo():Pixels {
  const p=new Uint8ClampedArray(side*side*4)
  for(let y=0,o=0;y<side;y++)for(let x=0;x<side;x++,o+=4){p[o]=x/2;p[o+1]=y/2;p[o+2]=(x+y)/4;p[o+3]=255}
  return p
}
const at=(p:Pixels,x:number,y:number)=>[...p.subarray((y*side+x)*4,(y*side+x)*4+3)]

test('each brush changes pixels under the finger and nothing outside its circle',()=>{
  const from=photo(), r=100, cx=240, cy=200
  const run=(use:(f:ReturnType<typeof blankField>)=>Box|undefined)=>{
    const field=blankField(), to=from.slice(), box=use(field)!
    render(from,to,field,box)
    let inside=0
    for(let y=0;y<side;y++)for(let x=0;x<side;x++){
      const o=(y*side+x)*4, moved=Math.abs(to[o]-from[o])+Math.abs(to[o+1]-from[o+1])
      if(Math.hypot(x-cx,y-cy)>=r+30)assert.equal(moved,0)
      else inside+=Number(moved>2)
    }
    assert.ok(inside>2500,'only '+inside+' pixels moved')
    return to
  }
  const spot=(x:number,y:number,p:Pixels)=>[at(p,x,y)[0]*2,at(p,x,y)[1]*2]
  // Smudging right brings the pixels from the left along.
  const pushed=run(f=>drag(f,210,cy,270,cy,r))
  assert.ok(spot(250,cy,pushed)[0]<235)
  for(const [brush,sign] of [['grow',1],['shrink',-1]] as [Brush,number][]) {
    const p=run(f=>dab(f,brush,cx,cy,r,.4))
    assert.ok(sign*(spot(cx+40,cy,p)[0]-(cx+40))<-4,brush)
    assert.ok(sign*(spot(cx-40,cy,p)[0]-(cx-40))>4,brush)
  }
  const spun=run(f=>dab(f,'swirl',cx,cy,r,.8))
  assert.ok(Math.abs(spot(cx+40,cy,spun)[1]-cy)>10)
})

test('strokes near or off the edge stay inside the picture',()=>{
  const field=blankField(), from=photo(), to=from.slice()
  for(const [x,y] of [[0,0],[side,side],[-60,240],[240,side+60],[-400,-400]])
    for(const brush of ['grow','shrink','swirl'] as Brush[]) dab(field,brush,x,y,104,.5)
  drag(field,-300,100,900,300,104)
  render(from,to,field,whole)
  assert.ok(field.x.every(Number.isFinite) && field.y.every(Number.isFinite))
  for(let i=0;i<side*side;i++) {
    const x=i%side+field.x[i], y=Math.floor(i/side)+field.y[i]
    assert.ok(x>-.01 && x<side-.99 && y>-.01 && y<side-.99)
  }
})

test('one-tap effects change the middle, keep the frame and never touch their starting picture',()=>{
  const from=photo(), copy=from.slice()
  for(const effect of ['head','eyes','squish','funhouse'] as Effect[]) {
    const field=blankField(), to=from.slice()
    distort(field,effect)
    const saved=copyField(field)
    render(from,to,field,whole)
    let moved=0
    for(let o=0;o<from.length;o+=4)moved+=Number(Math.abs(to[o]-from[o])+Math.abs(to[o+1]-from[o+1])>3)
    assert.ok(moved>side*side*.05,effect+' moved '+moved)
    for(const [x,y] of [[0,0],[side-1,0],[0,side-1],[side-1,side-1]])assert.deepEqual(at(to,x,y),at(from,x,y),effect)
    distort(field,effect)
    assert.notDeepEqual(field.x,saved.x)
  }
  assert.deepEqual(from,copy)
})
