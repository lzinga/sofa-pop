import type { Sound } from './sounds'

// Relative, so clips also load when the site lives in a subfolder.
const url = (id:string) => 'games/noise-complaint/audio/ui/'+id+'.mp3'
const beatMs = 1000
/** The held breath before the last sound of a story on the big stage. round/show.scss wobbles for as long. */
export const breath = 700

/** When each beat starts, in milliseconds. Sound and pictures both read this, so they land together. */
export const beatTimes = (beats:number,pause = 0) =>
  Array.from({length:beats},(_,i) => i*beatMs+(i && i === beats-1 ? pause : 0))

let context:AudioContext|undefined
/** How loud a clip is over time, from 0 to 1 in slices of 40 ms. The TV draws every sound from this. */
const slice = .04, shapes = new Map<string,number[]>()
function measure(buffer:AudioBuffer) {
  const data = buffer.getChannelData(0), size = Math.round(slice*buffer.sampleRate)
  const levels = Array.from({length:Math.ceil(data.length/size)},(_,i) => {
    let sum = 0
    const part = data.subarray(i*size,(i+1)*size)
    for (const v of part) sum += v*v
    return Math.sqrt(sum/part.length)
  })
  const top = Math.max(...levels) || 1
  return levels.map(level => level/top)
}
/** The loudness of a clip some seconds after it starts. Silent until it has loaded. */
export const loudness = (id:string,seconds:number) => shapes.get(id)?.[Math.floor(seconds/slice)] ?? 0
/** A clip as a number of bars, or nothing until it has loaded. */
export function waveform(id:string,bars:number) {
  const shape = shapes.get(id)
  return shape && Array.from({length:bars},(_,i) => {
    const from = Math.floor(i*shape.length/bars)
    return Math.max(...shape.slice(from,Math.max(from+1,Math.floor((i+1)*shape.length/bars))))
  })
}
export const duration = (id:string) => (shapes.get(id)?.length ?? 0)*slice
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
    // Lets iOS devices hosting the TV play stories with the side switch on silent.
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
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
      shapes.set(id,measure(buffer))
      return buffer
    }).catch(() => {
      // Skip it this time and try again on the next tap.
      clips.delete(id)
      return undefined
    })
    clips.set(id,clip)
  }
  return clip
}

/** Fetch and decode ahead of the TV reveal. */
export const preload = (palette:Sound[]) => Promise.all(palette.map(({id}) => load(id)))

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
