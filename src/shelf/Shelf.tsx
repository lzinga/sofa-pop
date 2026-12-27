import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks'
import type { ComponentChildren } from 'preact'
import type { Feedback } from '../../core/feedback'
import type { GameCard } from '../../core/game'
import { remote } from '../../core/remote'
import { perPage } from '../shelfLayout'

type Props = {
  games:GameCard[]
  open(game:GameCard):void
  home():void
  settings():void
  /** Only on the computer that runs the game. */
  practice?():void
  cue(sound:Feedback):void
}

export function Shelf({games,open,home,settings,practice,cue}:Props) {
  const [page,setPage] = useState(0), [shown,setShown] = useState(0)
  const pages = Math.ceil(games.length/perPage), cards = games.slice(page*perPage,(page+1)*perPage)
  const game = cards[shown], root = useRef<HTMLElement>(null)
  useEffect(() => remote(root.current!,{cue,back:home,
    focus:({dataset}) => { if (dataset.tile) setShown(+dataset.tile) }}),[])
  const turn = (by:number) => { setPage((page+by+pages)%pages); setShown(0) }

  return <main ref={root} class="shelf">
    <h1 data-text="Pick a game!">Pick a game!</h1>
    <Star left/><Star/>

    <section class="tiles" key={page} style={{'--columns':cards.length > 4 ? Math.ceil(cards.length/2) : cards.length}}>
      {cards.map((card,i) =>
        <button key={card.id} class={i === shown ? 'tile shown' : 'tile'} style={{'--i':i}} data-tone="launch" data-tile={i}
          data-start={i === shown ? '' : undefined} disabled={card.status !== 'lobby'}
          onClick={() => open(card)}>
          <img src={'games/'+card.id+'/art/cover.png'} alt=""/>
          <Fit>{card.title}</Fit>
        </button>)}
    </section>

    <section class="details" key={game.id+page} style={{background:game.accent}}>
      <Fit>{game.title}</Fit>
      <b>{game.status === 'lobby' ? <>{game.minPlayers}–{game.maxPlayers} players<i>•</i>{game.minutes.join('–')} min</> : 'Coming soon'}</b>
      <Fit class="hook">{game.hook}</Fit>
    </section>

    <Button class="home" tone="back" onClick={home}>Home</Button>
    <Button class="settings" onClick={settings}>Settings</Button>
    <aside>
      {practice ? <Button class="practice" onClick={practice}>Practice on this computer</Button>
        : <p>Pick a game, then scan its QR code with your phones.</p>}
      {pages > 1 && <nav>
        <Button tone="back" onClick={() => turn(-1)}>Previous</Button>
        <span>{page+1} / {pages}</span>
        <Button onClick={() => turn(1)}>Next</Button>
      </nav>}
    </aside>
  </main>
}

function Button({class:name='',tone,onClick,children}:{class?:string; tone?:Feedback; onClick():void; children:ComponentChildren}) {
  return <button class={'pill '+name} data-tone={tone} onClick={onClick}><span>{children}</span></button>
}

/** One line of text that shrinks when it is too long for its box. */
function Fit({class:name='',children}:{class?:string; children:string}) {
  const line = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = line.current!
    el.style.setProperty('--fit',String(Math.min(1,el.parentElement!.clientWidth && el.clientWidth/el.scrollWidth)))
  },[children])
  return <strong ref={line} class={'fit '+name}><span>{children}</span></strong>
}

const Star = ({left=false}) => <svg class={left ? 'star left' : 'star'} viewBox="-38 -38 76 76" aria-hidden="true">
  <path d="M0-30 7.85-7.85 30 0 7.85 7.85 0 30-7.85 7.85-30 0-7.85-7.85Z"/>
</svg>
