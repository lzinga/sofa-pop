import type { FunctionComponent } from 'preact'
import { useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks'
import type { Announcer } from '../Announcer'
import type { MusicState } from '../audio'
import type { RoundEffect } from '../feedback'
import { network, type LobbyGame } from '../game'
import { Backdrop } from '../backdrop'
import { liveScreen } from '../liveScreen'
import type { Config, Seat } from '../net'
import { roundScreen } from '../RoundScreen'
import { Session } from '../Session'
import { JoinPanel } from './JoinPanel'
import { menu } from './menu'
import { editName } from './NameEditor'
import { Button, Fit, Panel, Portrait, px, Screen, Star, Title } from './parts'
import { Seats, type Pose, type React } from './Seats'

export interface LobbySpec {
  game:LobbyGame
  /** The middle and the edge of the background. */
  colors:[string,string]
  /** Something of your own behind the lobby, such as the lamps of the Copycats café. */
  decor?:FunctionComponent
  /** Moves by the motion of a character or the name of a reaction. */
  poses:Record<string,Pose>
  /** The move of the Cheer button on the TV. */
  cheer:string
  /** The title of the character picker. */
  picker:string
  music():void
  /** A character sat down. */
  joined(actor:number):void
  settings():void
  leave():void
  /** Only the lobby, without rounds. */
  preview?:boolean
  connection?():Config
  score?(state:MusicState):void
  roundAudio?(active:boolean):number
  effect?(event:RoundEffect,actor?:number):void
  duck?(quiet:boolean):void
  mute?:{ on():boolean; toggle():void }
  countdown?(seconds:number):void
  voice?:Announcer
}

/** Holds the room of one visit to a lobby: its connection, the rounds in it and what the announcer says. */
function openLobby(spec:LobbySpec,redraw:()=>void,react:React) {
  const {game,voice} = spec
  const session = new Session(game,game.cast.map(actor => actor.name),game.lobby,spec.connection?.() ?? network(),update,react)
  const {room} = session
  const play = spec.preview ? undefined : game.live ? liveScreen(session,game.live) : game.play && roundScreen(session,game,{
    audio:spec.roundAudio ?? (() => 1),score:spec.score,effect:spec.effect,duck:spec.duck,mute:spec.mute,voice,countdown:spec.countdown
  })
  const startLabel = game.live ? 'Start game' : 'Start round'

  const asleep = () => {
    const names = room.seats.filter(p => !p.online).map(p => p.name)
    return names.length > 2 ? names.slice(0,2).join(', ')+' and '+(names.length-2)+' more' : names.join(' and ')
  }
  const missing = () => game.minPlayers-room.seats.length
  /** Why play cannot start yet. It is empty when the button works. */
  const blocked = () => missing() > 0 ? missing()+' more to start'
    : room.seats.filter(p => p.online).length < game.minPlayers ? 'Waiting for '+asleep() : ''
  function start() {
    menu.dismiss()
    voice?.stop()
    play!.start()
  }
  // The host's phone presses the same buttons as the remote.
  if (play) room.desk = {
    menu:() => play.menu() ?? {screen:'lobby',next:{label:startLabel,on:!blocked(),why:blocked()}},
    press:button => play.menu() ? play.press(button) : start()
  }

  // Greet the room once. A crowd that arrives together gets one remark, once it has settled.
  let arrived = 0, spoke = 0, called = false, played = false, settle:ReturnType<typeof setTimeout>|undefined
  function arrivals() {
    const joined = room.seats.length
    if (!voice || !play || play.menu()) return clearTimeout(settle)
    if (joined <= arrived) { arrived = joined; return }
    arrived = joined
    clearTimeout(settle)
    settle = setTimeout(() => {
      if (play.menu()) return
      const now = Date.now()
      // Everybody is here, or enough people to begin. This one is only said once.
      if (!called && !blocked()) { called = true; voice.say(game.id,'ready',{priority:2}) }
      else if (now-spoke > 15000) voice.say(game.id,'joined')
      else return
      spoke = now
    },2500)
  }
  function update() {
    if (room.live) clearTimeout(settle)
    else {
      if (room.round?.final) played = true
      if (play && 'update' in play) play.update()
      arrivals()
    }
    redraw()
  }

  /** The line below the seats. */
  function guidance() {
    if (!play) return 'Lobby preview   •   Select a player to manage their seat.'
    const {host} = room, few = missing() > 0 ? missing()+' more to start' : ''
    if (room.seats.some(p => !p.online)) return asleep()+', wake your phone!'+(blocked() ? few && '   •   '+few :
      game.live ? '   •   Or start now.' : '   •   Or start now. Late players join the next question.')
    if (host) return host.name+' runs the show from their phone!   •   '+(few || (played ? 'Another game? Choose End game here.' : 'Everyone in?'))
    return few ? (session.practice ? 'Choose characters   •   ' : 'Join on a phone   •   ')+few : 'Everyone in? Start when you’re ready!'
  }
  return {
    session,start,startLabel,blocked,guidance,playable:!!play,
    enter() {
      spec.music()
      if (play) voice?.say(game.id,'lobby-welcome',{delay:.8,fresh:4})
      // A TV page that comes back from the browser's memory keeps its room.
      const hide = (e:PageTransitionEvent) => e.persisted ? session.suspend() : session.close()
      const show = (e:PageTransitionEvent) => { if (e.persisted) void session.connect() }
      window.addEventListener('pagehide',hide)
      window.addEventListener('pageshow',show)
      void session.connect()
      return () => {
        clearTimeout(settle)
        play?.close()
        voice?.stop()
        window.removeEventListener('pagehide',hide)
        window.removeEventListener('pageshow',show)
        session.close()
      }
    }
  }
}

export function Lobby(spec:LobbySpec) {
  const {game,colors,decor:Decor,poses,cheer,settings,leave} = spec
  const [,redraw] = useReducer<number,void>(n => n+1,0), react = useRef<React>(null)
  const [lobby] = useState(() => openLobby(spec,() => redraw(),(seat,action) => react.current?.(seat,action)))
  useLayoutEffect(lobby.enter,[])
  const {session,playable} = lobby, {room} = session, {seats} = room
  const total = seats.length+' / '+game.maxPlayers+' joined'

  const end = () => menu.open('End this game?',<Panel title="End this game?" width={790} height={408} class="confirm">
    <p>Everyone will need to scan a new code.</p>
    <footer>
      <Button onClick={() => menu.dismiss()}>Stay</Button>
      <Button class="gold" onClick={leave}>End game</Button>
    </footer>
  </Panel>)

  return <Screen class="lobby" game={game.id} colors={colors} back={end} label={room.live ? game.title+', playing' :
    [game.title,session.status,room.code,total,room.locked ? 'locked' : 'open',
      ...seats.map(seat => seat.name+(seat.online ? '' : ' (saved)'))].join(', ')}>
    <Backdrop game={game} phase="lobby"/>
    {Decor && <Decor/>}
    <Button class="end" onClick={end}>End game</Button>
    <Button class="settings" onClick={settings}>Settings</Button>
    <header><Title color={game.accent}>{game.title}</Title><Star size={28} class="left"/><Star size={28}/></header>
    <JoinPanel session={session}/>
    <section class="room">
      <h2>{total}</h2>
      <Button class="lock" onClick={() => session.toggleLock()}>{room.locked ? 'Unlock room' : 'Lock room'}</Button>
      <Seats game={game} seats={seats} host={playable ? room.host?.number : undefined} poses={poses} react={react}
        onJoin={spec.joined} onSelect={seat => manage(session,seat)}/>
      <footer>
        {playable ? <Button class="gold start" main disabled={!!lobby.blocked()} onClick={lobby.start}>{lobby.startLabel}</Button>
          : <Button class="gold start" main disabled={room.locked || seats.length >= game.maxPlayers} onClick={() => pick(spec,session)}>+ Join here</Button>}
        <Button class="cheer" disabled={!seats.length} onClick={() => seats.forEach(seat => react.current?.(seat.number,cheer))}>Cheer!</Button>
      </footer>
    </section>
    <Fit class="guidance">{lobby.guidance()}</Fit>
  </Screen>
}

/** Remove or rename somebody. */
function manage(session:Session,seat:Seat) {
  const title = seat.local ? 'TV player' : 'Free this seat?'
  function remove() {
    if (session.room.seats.includes(seat)) session.remove(seat.number)
    menu.dismiss()
  }
  const rename = () => editName(seat.name,name => {
    if (name === null) return manage(session,seat)
    const issue = session.renameLocal(seat,name)
    if (issue) menu.message('Try again',issue)
  })
  menu.open(title,<Panel title={title} width={790} height={408} class="manage">
    <div><Fit>{seat.name}</Fit><small>Seat {seat.number}</small></div>
    <footer>
      <Button onClick={() => menu.dismiss()}>Cancel</Button>
      {seat.local && <Button onClick={rename}>Rename</Button>}
      <Button class="gold" onClick={remove}>Remove</Button>
    </footer>
  </Panel>)
}

/** Somebody without a phone picks a character on the TV. */
function pick(spec:LobbySpec,session:Session,name='') {
  const {game,picker} = spec, {seats} = session.room
  if (seats.length >= game.maxPlayers) return menu.message('Room full','All seats are taken.')
  const free = game.cast.map((actor,i) => ({...actor,i})).filter(({i}) => !seats.some(seat => seat.i === i))
  const small = free.length > 14, gap = small ? 140 : 167
  const columns = Math.min(small ? Math.ceil(free.length/3) : 7,free.length)
  function join(actor:number) {
    menu.dismiss()
    const issue = session.add(actor,name)
    if (issue) menu.message('Try again',issue)
  }
  menu.open(picker,<Panel title={picker} width={Math.max(720,columns*gap+121)} height={small ? 780 : free.length <= columns ? 494 : 660}
    class={small ? 'pick small' : 'pick'}>
    <Button class="gold" onClick={() => editName(name,next => pick(spec,session,next ?? name))}>{name ? 'Name: '+name : 'Use a custom name'}</Button>
    <div class="cast" style={{width:px(columns*gap)}}>
      {free.map(({i,name}) => <button key={i} onClick={() => join(i)}><Portrait game={game} actor={i}/><span>{name}</span></button>)}
    </div>
    <footer><Button onClick={() => menu.dismiss()}>Cancel</Button></footer>
  </Panel>)
}
