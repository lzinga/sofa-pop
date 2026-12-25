import type { Sound } from './sounds'

// Relative, so clips also load when the site lives in a subfolder. Shared by the phone and the TV card.
const url = (id:string) => 'games/noise-complaint/audio/ui/'+id+'.mp3'
const beatMs = 1000
/** The held breath before the last sound of a story on the big stage. round.css wobbles for as long. */
export const breath = 700

/** When each beat starts, in milliseconds. Sound and pictures both read this, so they land together. */
export const beatTimes = (beats:number,pause = 0) =>
  Array.from({length:beats},(_,i) => i*beatMs+(i && i === beats-1 ? pause : 0))

let context:AudioContext|undefined
const clips = new Map<string,Promise<AudioBuffer|undefined>>()
let stopCurrent:(()=>void)|undefined
let speaker:GainNode|undefined
/** Change the level of the story that is playing. */
export function storyVolume(volume:number) {
  if (speaker && context) speaker.gain.setTargetAtTime(Math.min(1,volume),context.currentTime,.015)
}

function audio() {
  if (!window.AudioContext) return
  if (!context) {
    // Lets iPhones play the pads with the side switch on silent.
    const session = (navigator as {audioSession?:{type:string}}).audioSession
    if (session) try { session.type = 'playback' } catch {}
    context = new AudioContext()
  }
  return context
}

function load(id:string) {
  const ctx = audio()
  if (!ctx) return Promise.resolve(undefined)
  let clip = clips.get(id)
  if (!clip) {
    clip = fetch(url(id)).then(async response => {
      if (!response.ok) throw Error('Missing '+id)
      return ctx.decodeAudioData(await response.arrayBuffer())
    }).catch(() => {
      // Skip it this time and try again on the next tap.
      clips.delete(id)
      return undefined
    })
    clips.set(id,clip)
  }
  return clip
}

/** Fetch and decode ahead of the first tap. */
export function preload(palette:Sound[]) { for (const {id} of palette) void load(id) }

/**
 * Play one sound per beat, with an optional pause before the last one. Only one story plays per page, so starting another stops this one.
 * end runs exactly once, whether the story finishes, is stopped or is replaced.
 */
export function playStory(story:Sound[],volume:number,on:{beat?:(i:number)=>void; end?:()=>void} = {},pause = 0) {
  stopCurrent?.()
  let over = false, timer:number|undefined, output:GainNode|undefined
  const ctx = volume > 0 ? audio() : undefined, times = beatTimes(story.length,pause)
  function stop() {
    if (over) return
    over = true
    clearTimeout(timer)
    if (stopCurrent === stop) stopCurrent = undefined
    if (output && ctx) {
      const last = output
      if (speaker === last) speaker = undefined
      last.gain.setTargetAtTime(0,ctx.currentTime,.015)
      setTimeout(() => last.disconnect(),120)
    }
    on.end?.()
  }
  stopCurrent = stop
  on.beat?.(0)

  function start(buffers:(AudioBuffer|undefined)[]) {
    if (over) return
    if (ctx) {
      speaker = output = ctx.createGain()
      output.gain.value = Math.min(1,volume)
      output.connect(ctx.destination)
      const t = ctx.currentTime+.02
      buffers.forEach((buffer,i) => {
        if (!buffer) return
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.connect(output!)
        source.start(t+times[i]/1000)
      })
    }
    const began = performance.now()
    let i = 1
    const next = () => {
      if (i >= story.length) return stop()
      on.beat?.(i++)
      wait()
    }
    // The last clip may ring a little past its beat.
    const wait = () => { timer = window.setTimeout(next,began+(times[i] ?? times[i-1]+beatMs+200)-performance.now()) }
    wait()
  }

  if (ctx) {
    // Resume inside the tap. A blocked or slow device still gets the silent light show.
    const ready = Promise.all([...story.map(({id}) => load(id)),ctx.resume().catch(() => {})])
    const wait = new Promise<undefined>(done => setTimeout(() => done(undefined),2500))
    void Promise.race([ready,wait]).then(done => start(done ? done.slice(0,story.length) as (AudioBuffer|undefined)[] : []))
  } else start([])
  return stop
}
