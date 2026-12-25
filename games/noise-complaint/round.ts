import type { RoundDefinition } from '../../core/round'
import { breath, playStory, preload, storyVolume } from './player'
import { dealPalette, deck, packPrompt, paletteSize, readPrompt, scenes, shuffle, validStory, type Sound } from './sounds'

const indices=Array.from({length:paletteSize},(_,i)=>i)
function validDraft(value:string) {
  const chosen=value.replaceAll('-','')
  return /^[0-7-]{3}$/.test(value) && new Set(chosen).size===chosen.length
}
function fill(draft='---') {
  if(!validDraft(draft))draft='---'
  const unused=shuffle(indices.filter(n=>!draft.includes(String(n))))
  return [...draft].map(n=>n==='-' ? unused.pop()! : Number(n))
}
const dealScene = deck(scenes,4)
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
  validDraft,
  showLabel:'Now playing:',
  maxEncorePlayers:6,
  timeoutMessage:'Time’s up! Your story went on air.',
  timeout:(_prompt,_variant,draft)=>fill(draft).join(''),
  create(players,n) {
    const title = dealScene(), twist = twists[(n-1)%twists.length]
    const prompts=new Map(players.map(seat=>[seat,packPrompt(title,dealPalette())]))
    return {
      title,seconds:45,
      prompt:seat=>prompts.get(seat)!,
      brief: n > 1 ? [twist.brief,'🎛️ Pick three different sounds from your new pads.','📺 Only the TV plays your story!'] : [
        '🎛️ Tap a beat, then a sound. Use three different sounds.',
        '🎧 Everyone has eight different sounds to play with.',
        '📺 Pick by name. Hear the sounds together on TV!'],
      recap: ['🎛️ Tap a beat, then a sound. Pick three different sounds.'],
      coach: twist.coach+'   •   Three different sounds   •   Your mix sends at zero',
      voteCoach: 'Pick your favourite. Not your own, nice try!',
      suspense: twist.suspense,
      nudge: names => 'Still making a racket: '+names+'. The neighbours can wait.',
      nudgeAfter: 120,
      // The prompt has the TV to itself until voting opens. Then the question repeats it.
      tease: '🎧 Ears open!',
      question: twist.question+' “'+title+'”?',
      aloud: {write:title},
      reveal: '“'+title+'” in three sounds!',
    }
  },
  valid: validStory,

  compose(root,prompt,submit,_variant,draft) {
    const {scene,palette}=readPrompt(prompt)!
    const story = [-1,-1,-1]
    let active = 0

    add(root,'h2','scene',scene)
    add(root,'p','swapHint','Tap three pads. Reuse a pad to swap beats.')
    const beats = add(root,'div','beats')
    const slots = story.map((_,i) => {
      const beat = add(beats,'button')
      beat.dataset.slot = String(i+1)
      beat.onclick = () => { active = i; draw() }
      return beat
    })
    const pads = add(root,'div','pads')
    palette.forEach((sound,i) => {
      const pad = add(pads,'button')
      pad.dataset.pad = sound.id
      pad.textContent = sound.name
      pad.onclick = () => {
        set(active,i)
        active = (active+1)%story.length
        if(story[active]!==-1 && story.includes(-1)) active=story.indexOf(-1)
        draw()
      }
    })

    const mix = add(root,'button','','🎲 Surprise me')
    mix.dataset.mix = ''
    const send = add(root,'button','','Send story')
    send.dataset.submit = ''

    // The same story as plain menus for keyboards and screen readers.
    const menus = add(root,'details','menus')
    add(menus,'summary','','Use menus instead')
    const selects = story.map((_,i) => {
      const row = add(menus,'label','','Beat '+(i+1))
      const select = add(row,'select')
      select.dataset.beat = String(i+1)
      select.add(new Option('Empty','-'))
      palette.forEach((s,index) => select.add(new Option(s.name,String(index))))
      select.onchange = () => { set(i,select.selectedIndex-1); draw() }
      return select
    })

    function set(beat:number,choice:number) {
      const other=story.indexOf(choice)
      if(choice!==-1 && other!==-1)story[other]=story[beat]
      story[beat]=choice
    }
    let lastDraft='---'
    function draw() {
      const current=story.map(n=>n===-1?'-':n).join('')
      send.disabled=story.includes(-1)
      pads.querySelectorAll('button').forEach((pad,n)=>{
        const index=story.indexOf(n)
        if(index===-1)delete pad.dataset.used
        else pad.dataset.used=String(index+1)
      })
      if(current!==lastDraft){lastDraft=current;draft?.(current)}
      slots.forEach((el,i) => {
        selects[i].selectedIndex=story[i]+1
        const sound = palette[story[i]]
        if(sound)el.textContent = sound.name
        else {
          el.replaceChildren()
          add(el,'i','','+')
          add(el,'span','','Beat '+(i+1))
        }
        el.setAttribute('aria-pressed',String(i === active))
        el.setAttribute('aria-label','Beat '+(i+1)+': '+(sound?.name ?? 'Empty')+(i === active ? '. Tap a sound to change it.' : ''))
      })
    }
    mix.onclick = () => {
      story.splice(0,story.length,...fill())
      active = 0
      draw()
    }
    send.onclick = () => submit(story.join(''))
    draw()
  },

  card(root,entry,volume,_variant,duck,prompt) {
    const {palette}=readPrompt(prompt)!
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
    const revealing = tv?.dataset.phase === 'vote'
    strip.classList.toggle('hush',revealing)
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
      },tiles.length && revealing ? breath : 0)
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
