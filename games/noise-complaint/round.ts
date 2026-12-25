import type { RoundDefinition } from '../../core/round'
import { breath, playStory, preload, storyVolume } from './player'
import { dealPalette, deck, packPalette, packPrompt, paletteSize, readPalette, readPrompt, scenes, shuffle, validStory, type Sound } from './sounds'

const dealScene = deck(scenes,4)
const label = (s:Sound) => s.emoji+' '+s.name
// Each round of a match judges the prompt another way. It only changes the vote, never what counts as a story.
const twists = [
  {brief:'🎛️ Fresh noises! Make the whole room laugh.', coach:'Tap a beat, then a sound',
    question:'Funniest take on', suspense:'And the loudest laugh goes to…'},
  {brief:'🎁 New twist: give your story a surprise ending!', coach:'Give it a surprise ending',
    question:'Best surprise ending for', suspense:'Nobody saw this coming…'},
  {brief:'🎭 New twist: make it as dramatic as you can!', coach:'Make it as dramatic as you can',
    question:'Most dramatic take on', suspense:'Somebody hold my popcorn…'},
  {brief:'🏆 Last one! No twist. Just nail that prompt!', coach:'Nail that prompt',
    question:'Who totally nailed', suspense:'The complaints are in, and they blame…'},
]
// Host lines that change from player to player.
const intros = ['presents…','swears this is how it went…','heard it through the wall…','would like to blame the dog…','has no regrets…']

function add<K extends keyof HTMLElementTagNameMap>(parent:HTMLElement,tag:K,name='',text='') {
  const el = document.createElement(tag)
  el.className = name
  el.textContent = text
  if (el instanceof HTMLButtonElement) el.type = 'button'
  parent.append(el)
  return el
}
function face(el:HTMLElement,{emoji,name}:Sound) {
  el.replaceChildren()
  add(el,'i','',emoji).setAttribute('aria-hidden','true')
  add(el,'span','',name)
}

export const round:RoundDefinition = {
  loud: true,
  validDraft:value=>/^[0-9]{0,4}$/.test(value),
  showLabel:'Now playing:',
  maxEncorePlayers:6,
  timeoutMessage:'Time’s up! Your story went on air.',
  timeout(prompt){
    const secret=readPrompt(prompt)!.slot
    const others=Array.from({length:paletteSize},(_,i)=>i).filter(i=>i!==secret)
    return shuffle([secret,...shuffle(others).slice(0,3)]).join('')
  },
  create(players,n) {
    const title = dealScene(), twist = twists[(n-1)%twists.length]
    // Everyone shares the eight pads. Secrets only repeat when there are more than eight players.
    const slots = shuffle(Array.from({length:paletteSize},(_,i) => i))
    return {
      title,seconds:45,
      variant: packPalette(dealPalette()),
      prompt: seat => packPrompt(title,slots[Math.max(0,players.indexOf(seat))%paletteSize]),
      brief: n > 1 ? [twist.brief,'🤐 New secret sound too. Sneak it in!','🔈 Phones down low. The TV does the shouting!'] : [
        '🎛️ Show us how that sounds in four noises! Tap a beat, then a sound.',
        '🤐 Your phone has a secret sound. Sneak it in!',
        '🔈 Turn phones down low. No spoilers!'],
      recap: ['🎛️ Tap a beat, then a sound. Your secret one has to be in there!'],
      coach: twist.coach+'   •   Include your secret sound   •   Your mix sends at zero',
      voteCoach: 'Pick your favourite. Not your own, nice try!',
      suspense: twist.suspense,
      nudge: names => 'Still making a racket: '+names+'. The neighbours can wait.',
      nudgeAfter: 120,
      // The prompt has the TV to itself until voting opens. Then the question repeats it.
      tease: '🎧 Ears open!',
      question: twist.question+' “'+title+'”?',
      aloud: {write:title},
      reveal: '“'+title+'” with a secret sound hidden in every story!',
    }
  },
  valid: validStory,

  compose(root,prompt,submit,variant,draft) {
    const palette = readPalette(variant)
    const {scene,slot:secret} = readPrompt(prompt) ?? {scene:prompt,slot:0}
    preload(palette)
    // Start with a random story that already works, ready to remix.
    const story = shuffle([secret,...shuffle(palette.map((_,i) => i).filter(i => i !== secret)).slice(0,3)])
    let active = 0, stop = () => {}

    add(root,'h2','scene',scene)
    const mission = add(root,'p','secret','🤫 Your secret sound: ')
    add(mission,'b','',label(palette[secret]))

    const beats = add(root,'div','beats')
    const slots = story.map((_,i) => {
      const beat = add(beats,'button')
      beat.dataset.slot = String(i+1)
      beat.onclick = () => { active = i; draw(); hear([palette[story[i]]]) }
      return beat
    })
    const pads = add(root,'div','pads')
    palette.forEach((sound,i) => {
      const pad = add(pads,'button')
      pad.dataset.pad = sound.id
      face(pad,sound)
      if (i === secret) pad.classList.add('mine')
      pad.onclick = () => {
        set(active,i)
        active = (active+1)%story.length
        draw()
        hear([sound],pad)
      }
    })

    const tools = add(root,'div','tools')
    const preview = add(tools,'button','','▶ Preview'), mix = add(tools,'button','','🎲 Surprise me')
    preview.dataset.preview = mix.dataset.mix = ''
    const send = add(root,'button')
    send.dataset.submit = ''

    // The same story as plain menus for keyboards and screen readers.
    const menus = add(root,'details','menus')
    add(menus,'summary','','Use menus instead')
    const selects = story.map((choice,i) => {
      const row = add(menus,'label','','Beat '+(i+1))
      const select = add(row,'select')
      select.dataset.beat = String(i+1)
      palette.forEach((s,index) => select.add(new Option(label(s),String(index))))
      select.selectedIndex = choice
      select.onchange = () => { stop(); set(i,select.selectedIndex); draw() }
      return select
    })

    function set(beat:number,choice:number) { story[beat] = choice; selects[beat].selectedIndex = choice }
    let lastDraft=''
    function draw() {
      const current=story.join('')
      if(current!==lastDraft){lastDraft=current;draft?.(current)}
      slots.forEach((el,i) => {
        const sound = palette[story[i]]
        face(el,sound)
        el.classList.toggle('mine',story[i] === secret)
        el.setAttribute('aria-pressed',String(i === active))
        el.setAttribute('aria-label','Beat '+(i+1)+': '+sound.name+(i === active ? '. Tap a sound to change it.' : ''))
      })
      send.disabled = !validStory(story.join(''),prompt)
      send.textContent = send.disabled ? 'Add '+label(palette[secret]) : 'Send story'
    }
    function hear(sounds:Sound[],pad?:HTMLElement) {
      const whole = sounds.length > 1
      stop = playStory(sounds,.75,{
        beat(i) {
          if (whole) {
            preview.textContent = '■ Stop'
            slots.forEach((el,n) => el.classList.toggle('on',n === i))
          } else pad?.classList.add('on')
        },
        end() {
          preview.textContent = '▶ Preview'
          for (const el of [...slots,pad]) el?.classList.remove('on')
          stop = () => {}
        },
      })
    }
    preview.onclick = () => {
      if (preview.textContent!.startsWith('■')) stop()
      else hear(story.map(i => palette[i]))
    }
    mix.onclick = () => {
      stop()
      shuffle([secret,...shuffle(palette.map((_,i) => i).filter(i => i !== secret)).slice(0,3)])
        .forEach((choice,i) => set(i,choice))
      active = 0
      draw()
      hear(story.map(i => palette[i]))
    }
    send.onclick = () => { stop(); submit(story.join('')) }
    draw()
    return () => stop()
  },

  card(root,entry,volume,variant,duck) {
    const palette = readPalette(variant)
    const story = [...entry].map(n => palette[Number(n)])
    preload(story)
    const strip = add(root,'div','story')
    const beats = story.map(sound => {
      const beat = add(strip,'span')
      face(beat,sound)
      return beat
    })
    const play = add(root,'button','','▶ Play story')
    play.dataset.play = ''
    const card = root.closest('article'), tv = root.closest<HTMLElement>('#partyRound')
    // Before the vote the card keeps its story to itself until the show is over.
    const secret = tv?.dataset.phase === 'vote'
    strip.classList.toggle('hush',secret)
    let stop:(()=>void)|undefined
    function perform(tiles:HTMLElement[] = [],done?:()=>void) {
      stop = playStory(story,volume(),{
        beat(i) {
          if (!i) { duck?.(true); card?.classList.add('playing') }
          beats.forEach((el,n) => el.classList.toggle('on',n === i))
          tiles.forEach((el,n) => {
            el.classList.toggle('on',n === i)
            el.classList.toggle('soon',n > i)
          })
          play.textContent = '■ Stop'
        },
        end() {
          stop = undefined
          duck?.(false)
          card?.classList.remove('playing')
          for (const el of [...beats,...tiles]) el.classList.remove('on')
          play.textContent = '↻ Play again'
          done?.()
        },
      },tiles.length && secret ? breath : 0)
    }
    /** One story fills the TV and gives away one sound at a time. The next story replaces it. */
    function stage() {
      if (!tv || !card) return []
      tv.querySelector('.stage')?.remove()
      tv.classList.add('showing')
      const show = document.createElement('section')
      show.className = 'stage'
      tv.querySelector('main')!.after(show)
      const actor = add(show,'header')
      actor.append(card.querySelector('.portrait')!.cloneNode())
      add(actor,'b','',card.querySelector('b')!.textContent!)
      add(actor,'span','',intros[Number(card.dataset.seat)%intros.length])
      const line = add(show,'div','line')
      return story.map(sound => {
        const tile = add(line,'span','soon')
        face(tile,sound)
        return tile
      })
    }
    play.onclick = () => stop ? stop() : perform()
    return {
      // Runs when voting opens and when the screen changes, so nothing stays hidden or on stage.
      stop() {
        stop?.()
        strip.classList.remove('hush')
        tv?.classList.remove('showing')
        tv?.querySelector('.stage')?.remove()
      },
      volume: () => storyVolume(volume()),
      show:() => new Promise<void>(done => perform(stage(),done)),
    }
  }
}
