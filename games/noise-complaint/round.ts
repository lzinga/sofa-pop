import type { RoundDefinition } from '../../core/round'

const scenes = [
  'Dad tries to sneak a midnight snack',
  'The dog takes over the school bus',
  'Grandma lands on the moon',
  'The birthday cake makes a getaway',
  'A dinosaur joins the family band',
]

// One beat lasts a second. Each note specifies its offset, length and pitch sweep.
type Note = [number, number, number, number, OscillatorType?]
const sounds: { name:string, notes:Note[] }[] = [
  { name:'Doorbell', notes:[[0,.46,740,740],[.41,.58,587,587]] },
  { name:'Boing', notes:[[0,.2,100,710,'triangle'],[.18,.56,710,92,'triangle']] },
  { name:'Siren', notes:[[0,.38,350,850,'triangle'],[.38,.48,850,350,'triangle']] },
  { name:'Bubbles', notes:[[0,.13,320,870],[.18,.15,450,1300],[.5,.23,230,760]] },
  { name:'Big stomp', notes:[[0,.35,170,45,'triangle'],[.42,.56,155,40,'triangle']] },
  { name:'Honk', notes:[[0,.25,285,271,'sawtooth'],[.34,.5,286,252,'sawtooth']] },
  { name:'Whistle', notes:[[0,.32,780,1590],[.32,.49,1590,460]] },
  { name:'Oops', notes:[[0,.24,440,395,'triangle'],[.28,.68,294,115,'triangle']] },
]

let context: AudioContext | undefined
let stop: (()=>void) | undefined

// One active preview across every card. Never leave a story playing after a transition.
function player(button:HTMLButtonElement, sequence:()=>number[], volume:number) {
  const label = button.textContent
  let output: GainNode | undefined
  let timer: number | undefined
  function cancel() {
    if (stop === cancel) stop = undefined
    clearInterval(timer)
    output?.disconnect()
    output = undefined
    button.textContent = label
  }
  button.onclick = () => {
    if (stop === cancel) return cancel()
    stop?.()
    stop = cancel
    const beats = sequence()
    const ctx = window.AudioContext && volume > 0 ? (context ??= new AudioContext()) : undefined
    const start = ctx ? ctx.currentTime+.03 : 0
    if (ctx) {
      void ctx.resume().catch(() => {})
      output = ctx.createGain()
      output.gain.value = volume
      output.connect(ctx.destination)
      beats.forEach((beat,i) => {
        for (const [delay,length,from,to,type='sine'] of sounds[beat].notes) {
          const t = start+i+delay
          const osc = ctx.createOscillator(), gain = ctx.createGain()
          osc.type = type
          osc.frequency.setValueAtTime(from,t).exponentialRampToValueAtTime(to,t+length)
          gain.gain.setValueAtTime(0,t).linearRampToValueAtTime(type === 'sawtooth' ? .065 : .22,t+.012)
            .exponentialRampToValueAtTime(.0001,t+length)
          osc.connect(gain).connect(output!)
          osc.start(t)
          osc.stop(t+length)
        }
      })
    }
    let i = 0
    function next() {
      if (i === beats.length) return cancel()
      button.textContent = '■ '+(i+1)+' · '+sounds[beats[i++]].name
    }
    next()
    timer = window.setInterval(next,1000)
  }
  return cancel
}

const secret = (prompt:string) => sounds.findIndex(sound => prompt.endsWith(' '+sound.name))

export const round: RoundDefinition = {
  create(players,roundNumber) {
    const title = scenes[roundNumber % scenes.length]
    const offset = Math.floor(Math.random()*sounds.length)
    return {
      title,
      prompt: seat => title+' • Secret sound: '+sounds[(players.indexOf(seat)+offset)%sounds.length].name,
      question:'Which four-second story made you laugh most?',
      reveal:'Everyone had to hide a secret sound in the story!',
    }
  },
  valid(entry,prompt) {
    return /^[0-7]{4}$/.test(entry) && entry.includes(String(secret(prompt)))
  },
  compose(root,prompt,submit) {
    const heading = document.createElement('h2'), hint = document.createElement('p')
    heading.textContent = prompt
    hint.textContent = 'Choose one sound per second. Keep your secret sound somewhere in the mix.'
    const grid = document.createElement('div')
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px'
    const choices = Array.from({length:4},(_,i) => {
      const label = document.createElement('label')
      label.textContent = 'Beat '+(i+1)
      const select = document.createElement('select')
      select.dataset.beat = String(i+1)
      select.style.cssText = 'display:block;width:100%;padding:8px;font:inherit;font-size:16px;min-height:44px;border-radius:12px;background:#fff;color:#31162f'
      sounds.forEach((s,index) => select.add(new Option(s.name,String(index))))
      select.selectedIndex = Math.floor(Math.random()*sounds.length)
      label.append(select)
      grid.append(label)
      return select
    })
    choices[Math.floor(Math.random()*4)].selectedIndex = secret(prompt)
    const sequence = () => choices.map(choice => choice.selectedIndex)
    const preview = document.createElement('button'), send = document.createElement('button')
    preview.type = send.type = 'button'
    preview.dataset.preview = send.dataset.submit = ''
    preview.textContent = '▶ Preview'
    const cancel = player(preview,sequence,.65)
    function update() {
      cancel()
      send.disabled = !round.valid(sequence().join(''),prompt)
      send.textContent = send.disabled ? 'Add '+sounds[secret(prompt)].name : 'Send story'
    }
    grid.onchange = update
    update()
    send.onclick = () => { cancel(); submit(sequence().join('')) }
    root.append(heading,hint,grid,preview,send)
    return cancel
  },
  card(root,entry,volume) {
    const beats = entry.split('').map(Number)
    const caption = document.createElement('div'), play = document.createElement('button')
    caption.textContent = beats.map(i => sounds[i].name).join(' → ')
    caption.style.cssText = 'font-size:16px;line-height:1.2'
    play.type = 'button'
    play.textContent = '▶ Play story'
    play.dataset.play = ''
    root.append(caption,play)
    return player(play,()=>beats,volume)
  }
}
