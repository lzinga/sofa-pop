import { render } from 'preact'
import { useState } from 'preact/hooks'
import { defineStep } from '../../core/steps/step'
import { screen } from '../../core/view'
import { breath, duration, loudness, playStory, preload, storyVolume, waveform } from './player'
import { shuffle, soundOf, type Sound } from './sounds'

/** pads are the ids of this player's own sounds. The answer is three of them in order. */
export interface Studio { scene:string; pads:string[] }
const beats=[0,1,2]
/** Three beats, no sound twice. '' is an empty beat. */
const arrangement=(value:unknown,{pads}:Studio):value is string[]=>
  Array.isArray(value) && value.length===beats.length &&
  value.every((id,i)=>id==='' || pads.includes(id) && value.indexOf(id)===i)
function fill(pads:string[],story=['','','']) {
  const spare=shuffle(pads.filter(id=>!story.includes(id)))
  return story.map(id=>id || spare.pop()!)
}
// Lines that change from card to card. They must not tell whose it is.
const intros=['is a true story…','swears this is how it went…','heard it through the wall…','would like to blame the dog…','has no regrets…']

/** The real shape of a recording, so no two sounds look alike. The bars light up in time with it. */
function Wave({id,bars}:{id:string;bars:number}) {
  const levels=waveform(id,bars) ?? beats.flatMap(()=>[.3,.6,.4]).slice(0,bars)
  return <svg class="wave" viewBox={'0 0 '+levels.length*4+' 24'} style={{'--long':duration(id)+'s'}}>
    {levels.map((level,i)=>{
      const height=3+21*level
      return <rect x={i*4+.5} y={12-height/2} width="3" height={height} rx="1.5" style={{'--at':i/levels.length}}/>
    })}
  </svg>
}
const Speaker=()=><svg class="speaker" viewBox="0 0 60 60">
  <rect x="3" y="3" width="54" height="54" rx="10"/>
  <g class="cone"><circle cx="30" cy="32" r="20"/><circle cx="30" cy="32" r="12"/><circle cx="30" cy="32" r="5"/></g>
  <circle cx="11" cy="11" r="2.5"/><circle cx="49" cy="11" r="2.5"/>
</svg>

export const storyStep=(seconds:number)=>defineStep<Studio,string[]>({
  seconds,resume:true,
  valid:(answer,studio):answer is string[]=>arrangement(answer,studio) && answer.every(Boolean),
  partial:arrangement,
  timeout:({pads},draft)=>fill(pads,draft),
  // The longest names, for the layout tests.
  sample:({pads})=>[...pads].sort((a,b)=>soundOf(b).name.length-soundOf(a).name.length).slice(0,3),

  // Silent on purpose: everybody hears the story for the first time together on the TV.
  phone:screen(({prompt:{scene,pads},submit,draft,saved})=>{
    const [{story,active},set]=useState(()=>{
      const story=saved ?? ['','','']
      return {story,active:Math.max(0,story.indexOf(''))}
    })
    const full=story.every(Boolean), nameOf=(id:string)=>soundOf(id).name
    function change(next:string[],active:number) {
      set({story:next,active})
      if(next.join()!==story.join()) draft(next)
    }
    /** A sound that is already in the story swaps places. */
    const put=(beat:number,id:string)=>
      story.map((old,i)=>i===beat?id:id && old===id?story[beat]:old)
    function tap(id:string) {
      const next=put(active,id), after=(active+1)%beats.length
      change(next,next[after] && next.includes('')?next.indexOf(''):after)
    }
    return <>
      <h2>{scene}</h2>
      <p class="swapHint">Tap three pads. Reuse a pad to swap beats.</p>
      <div class="beats">
        {story.map((id,i)=>
          <button key={i+id} type="button" data-slot={i+1} aria-pressed={i===active} onClick={()=>set({story,active:i})}
            aria-label={'Beat '+(i+1)+': '+(id?nameOf(id):'Empty')+(i===active?'. Tap a sound to change it.':'')}>
            {id?nameOf(id):<><i>+</i><span>Beat {i+1}</span></>}
          </button>)}
      </div>
      <div class="pads">
        {pads.map(id=>
          <button type="button" data-pad={id} data-used={story.includes(id)?story.indexOf(id)+1:undefined}
            onClick={()=>tap(id)}>{nameOf(id)}</button>)}
      </div>
      <button type="button" data-mix="" onClick={()=>change(fill(pads),0)}>Surprise me</button>
      <button type="button" data-submit="" disabled={!full} onClick={()=>submit(story)}>Send story</button>
      {/* The same story as plain menus for keyboards and screen readers. */}
      <details class="menus">
        <summary>Use menus instead</summary>
        {story.map((id,i)=>
          <label>Beat {i+1}
            <select data-beat={i+1} value={id} onChange={e=>change(put(i,e.currentTarget.value),active)}>
              <option value="">Empty</option>
              {pads.map(pad=><option value={pad}>{nameOf(pad)}</option>)}
            </select>
          </label>)}
      </details>
    </>
  }),

  // Three sealed speakers land on the card. What is in them stays a secret until the show.
  sent(root) {
    render(<div class="crates" role="img" aria-label="Sent">{beats.map(()=><Speaker/>)}</div>,root)
  },

  // Until the votes are in, people only hear a story. Whose it is and what the sounds are called comes with the result.
  card(root,answer,tv) {
    const story=answer.map(soundOf), ahead=!!tv?.ahead
    // on is the beat that plays now. The big stage shows a question mark for every beat after reached.
    let on=-1, reached=-1, played=false, hush=ahead, over=false, began=0, frame=0
    let stage:HTMLElement | undefined, stop:(()=>void) | undefined
    if(tv) void preload(story).then(draw)
    function draw() {
      render(<>
        <div class={'story'+(ahead?' secret':'')+(hush?' hush':'')}>
          {story.map((sound,i)=><span class={i===on?'on':''} data-kind={ahead?undefined:sound.kind}>
            <i aria-hidden="true"><Wave id={sound.id} bars={ahead?20:7}/></i>{!ahead && <span>{sound.name}</span>}
          </span>)}
        </div>
        {tv && <button type="button" data-play="" onClick={()=>stop?stop():play()}>
          {on>=0?'Stop':played?'Play again':'Play story'}
        </button>}
      </>,root)
      // One story fills the TV and gives away one sound at a time.
      if(stage) render(<>
        {/* The neighbours wake up, two more with every sound. */}
        <div class="windows" aria-hidden="true">
          {Array.from({length:6},(_,i)=><i class={i<=reached*2+1?'lit':''}/>)}
        </div>
        <div class={'line'+(ahead?' secret':'')+(over?' bow':'')}>
          {story.map((sound,i)=>
            <span key={i} class={i===on?'on':i>reached?'soon':''} data-kind={ahead?undefined:sound.kind}>
              <i aria-hidden="true"><Speaker/><Wave id={sound.id} bars={24}/></i>
              {!ahead && <span>{sound.name.split(' ').map((word,n)=><>{n?' ':''}<em style={{'--word':n}}>{word}</em></>)}</span>}
            </span>)}
        </div>
      </>,stage)
    }
    /** The whole stage moves with the loudness of the recording itself. */
    function pulse() {
      cancelAnimationFrame(frame)
      const box=stage?.parentElement
      if(!box) return
      box.style.setProperty('--loud',String(on<0?0:loudness(story[on].id,(performance.now()-began)/1000)))
      if(on>=0) frame=requestAnimationFrame(pulse)
    }
    function play(pause=0,done?:()=>void) {
      stop=playStory(story,tv!.volume(),{
        beat(i) {
          if(!i) tv!.playing(true)
          on=reached=i
          began=performance.now()
          draw()
          pulse()
        },
        end() {
          stop=undefined
          on=-1
          played=over=true
          tv!.playing(false)
          draw()
          pulse()
          done?.()
        }
      },pause)
    }
    draw()
    if(tv) return {
      loud:true,
      intro:intros[tv.position%intros.length],
      show:box=>new Promise(done=>{
        stage=box
        over=false
        reached=-1
        play(ahead?breath:0,done)
      }),
      stop() {
        stop?.()
        stage=undefined
        hush=false
        draw()
      },
      volume:()=>storyVolume(tv.volume())
    }
  }
})
