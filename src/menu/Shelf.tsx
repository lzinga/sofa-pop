import { useState } from 'preact/hooks'
import { menu, type MenuPage } from '../../core/menu/menu'
import { Button, Fit, Panel, Screen, Star, Title } from '../../core/menu/parts'
import { openRoom } from '../../core/Session'
import { shelf } from '../catalog'
import { desktop, practice } from '../connection'
import { settings } from './Settings'

/** Games on one page of the shelf, in up to two rows. */
export const perPage = 8
const cover = (id:string) => 'games/'+id+'/art/cover.webp'
/** The shelf opens where it was. */
let last = 0

export const shelfPage:MenuPage = {
  id:'shelf',label:'game shelf',fallback:'home',
  files:() => [...new Set(shelf.map(game => cover(game.id)))],view:Shelf
}

function Shelf() {
  const [page,setPage] = useState(last), [shown,setShown] = useState(0)
  const pages = Math.ceil(shelf.length/perPage), games = shelf.slice(page*perPage,(page+1)*perPage), game = games[shown]
  const guests = openRoom()?.room.guests
  // Home closes the room.
  const home = () => !guests ? menu.go('home') : menu.open('End the party?',<Panel title="End the party?" width={790} height={408} class="confirm">
    <p>The room closes. Next time, everyone scans a new code.</p>
    <footer>
      <Button onClick={() => menu.dismiss()}>Stay</Button>
      <Button class="gold" onClick={() => menu.go('home')}>End party</Button>
    </footer>
  </Panel>)
  const turn = (by:number) => { setPage(last = (page+by+pages)%pages); setShown(0) }
  // The highlight stays when the pointer leaves, so the bar always describes something.
  const show = ({dataset}:HTMLElement) => { if (dataset.tile) setShown(Number(dataset.tile)) }

  return <Screen class="shelf" colors={['#16b3a0','#005564']} back={home} onFocus={show}
    label={'Pick a game. '+games.map(g => g.title+(g.status === 'lobby' ? '' : ' coming soon')).join(', ')+(pages > 1 ? '. Page '+(page+1)+' of '+pages : '')}>
    <Title size={84}>Pick a game!</Title>
    <Star at={[484,104]}/><Star at={[1116,68]}/>

    <section class="tiles" key={page} style={{'--columns':games.length > 4 ? Math.ceil(games.length/2) : games.length}}>
      {games.map((card,i) =>
        <button key={i} class={i === shown ? 'tile shown' : 'tile'} style={{'--i':i}} data-tone="launch" data-tile={i}
          data-start={i === shown ? '' : undefined} disabled={card.status !== 'lobby'} onClick={() => menu.go(card.id,'zoom')}>
          <img src={cover(card.id)} alt=""/>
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
      {guests ? <p>Your phones are still connected. Pick the next game!</p> : window.__LOCAL_TOOLS__ && desktop && !practice ? <Button class="gold practice" onClick={() => location.assign('practice.html')}>Practice on this computer</Button>
        : <p>{practice ? 'Your four controllers connect automatically.' : 'Pick a game, then scan its QR code with your phones.'}</p>}
      {pages > 1 && <nav>
        <Button tone="back" onClick={() => turn(-1)}>Previous</Button>
        <span>{page+1} / {pages}</span>
        <Button onClick={() => turn(1)}>Next</Button>
      </nav>}
    </aside>
  </Screen>
}
