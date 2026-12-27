import { render } from 'preact'
import { useState } from 'preact/hooks'
import { defineStep } from '../../core/steps/step'
import { screen } from '../../core/view'
import { breath, playStory, preload, storyVolume } from './player'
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
// Host lines that change from player to player.
const intros=['presents…','swears this is how it went…','heard it through the wall…','would like to blame the dog…','has no regrets…']

const Face=({emoji,name}:Sound)=><><i aria-hidden="true">{emoji}</i><span>{name}</span></>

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
          <button type="button" data-slot={i+1} aria-pressed={i===active} onClick={()=>set({story,active:i})}
            aria-label={'Beat '+(i+1)+': '+(id?nameOf(id):'Empty')+(i===active?'. Tap a sound to change it.':'')}>
            {id?nameOf(id):<><i>+</i><span>Beat {i+1}</span></>}
          </button>)}
      </div>
      <div class="pads">
        {pads.map(id=>
          <button type="button" data-pad={id} data-used={story.includes(id)?story.indexOf(id)+1:undefined}
            onClick={()=>tap(id)}>{nameOf(id)}</button>)}
      </div>
      <button type="button" data-mix="" onClick={()=>change(fill(pads),0)}>🎲 Surprise me</button>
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

  card(root,answer,tv) {
    const story=answer.map(soundOf), ahead=!!tv?.ahead
    // on is the beat that plays now. The big stage shows a question mark for every beat after reached.
    let on=-1, reached=-1, played=false, hush=ahead
    let stage:HTMLElement | undefined, stop:(()=>void) | undefined
    if(tv) preload(story)
    function draw() {
      render(<>
        <div class={hush?'story hush':'story'}>
          {story.map((sound,i)=><span class={i===on?'on':''}><Face {...sound}/></span>)}
        </div>
        {tv && <button type="button" data-play="" onClick={()=>stop?stop():play()}>
          {on>=0?'■ Stop':played?'↻ Play again':'▶ Play story'}
        </button>}
      </>,root)
      // One story fills the TV and gives away one sound at a time.
      if(stage) render(<div class="line">
        {story.map((sound,i)=><span class={i===on?'on':i>reached?'soon':''}><Face {...sound}/></span>)}
      </div>,stage)
    }
    function play(pause=0,done?:()=>void) {
      stop=playStory(story,tv!.volume(),{
        beat(i) {
          if(!i) tv!.playing(true)
          on=reached=i
          draw()
        },
        end() {
          stop=undefined
          on=-1
          played=true
          tv!.playing(false)
          draw()
          done?.()
        }
      },pause)
    }
    draw()
    if(tv) return {
      intro:intros[tv.seat%intros.length],
      show:box=>new Promise(done=>{
        stage=box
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
