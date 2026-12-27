import { useLayoutEffect, useRef } from 'preact/hooks'
import { paintCode } from '../net'
import type { Session } from '../Session'
import { menu } from './menu'
import { Button, Fit } from './parts'

/** The ticket with the QR code and the room code. */
export function JoinPanel({session}:{session:Session}) {
  const {room,link,status,practice} = session, code = useRef<HTMLCanvasElement>(null)
  const ready = status === 'ready', waiting = status === 'connecting' || status === 'reconnecting'
  const full = room.seats.length === room.settings.maxPlayers, scan = ready && !!link
  // A returning phone can take its own seat even while new ones cannot join, so the code stays.
  useLayoutEffect(() => { if (scan) paintCode(code.current!,link) },[scan,link])

  function help() {
    if (!ready) return void session.connect()
    if (practice) return menu.message('Practice room','Pick a different character on each controller. Once everyone has joined, start the round on the TV.')
    if (!link) return menu.message('Local controllers','Open phone.html on this computer and enter the room code. To scan from phones, connect this computer to Wi-Fi. The code then appears by itself.')
    const address = new URL(link)
    menu.message('Join on your phone','Open '+address.host+address.pathname+' and enter '+room.code+
      (address.hostname.endsWith('.local') ? '. Use the same Wi-Fi as the TV.' : '.'))
  }
  // Codes for the public site are long.
  const long = room.code.length > 6
  return <section class="ticket">
    <h2>{full ? 'Room full' : room.locked ? 'Joins paused' : !ready ? 'Phone link' : link ? 'Scan to join!' : practice ? 'Practice room' : 'Local room'}</h2>
    <div class="code">
      {scan ? <canvas ref={code}/> : <p>{waiting ? 'Connecting…' : !ready ? 'Connection offline. Try again.' :
        practice ? 'Choose a character on each controller below or beside the TV.' : 'Wi-Fi code unavailable. Open a controller on this computer.'}</p>}
    </div>
    <small>ROOM CODE</small>
    <Fit class={long ? 'long' : ''}>{long ? room.code.match(/.{4}/g)!.join(' ') : room.code}</Fit>
    <Button class="gold help" disabled={waiting} onClick={help}>{ready ? 'Need help?' : waiting ? 'Please wait' : 'Try again'}</Button>
  </section>
}
