import { paintCode } from './net'
import { PartyScene, dark, gold } from './PartyScene'
import type { Session } from './Session'

export function joinPanel(s: PartyScene, x: number, y: number, session: Session) {
  const ticket = s.group(x,y)
  s.plate(0,0,405,612,undefined,33,ticket)
  const title = s.label(0,-239,'Scan to join!',44,dark,ticket)
  s.plate(0,-44,298,298,0xffffff,15,ticket,0)
  const status = s.label(0,-44,'Connecting…',28,dark,ticket,true).setWordWrapWidth(269)
  s.label(0,143,'ROOM CODE',23,dark,ticket,true).setLetterSpacing(3)
  const code = s.label(0,193,session.room.code,61,dark,ticket).setLetterSpacing(5)
  const help = s.button(x,y+259,235,'Need help?',() => {
    if (session.status === 'ready') {
      if(session.practice) return s.message('Practice room','Pick a different character on each controller. Once everyone has joined, start the round on the TV.')
      if(!session.link) return s.message('Local controllers','Open phone.html on this computer and enter the room code. To scan from phones, connect this computer to Wi-Fi. The code then appears by itself.')
      const address = new URL(session.link)
      s.message('Join on your phone','Open '+address.host+address.pathname+' and enter '+session.room.code+
        (address.hostname.endsWith('.local') ? '. Use the same Wi-Fi as the TV.' : '.'))
    } else if (session.status !== 'connecting' && session.status !== 'reconnecting') {
      void session.connect()
    }
  },gold,51,25)
  const key = 'lobby-join-qr'
  let last = ''
  const qr = s.add.image(0,-44,'__WHITE').setVisible(false)
  ticket.add(qr)
  s.events.once('shutdown', () => { if (s.textures.exists(key)) s.textures.remove(key) })
  return () => {
    const { room, link } = session
    const hosted=room.code.length>6
    code.setText(hosted ? room.code.match(/.{4}/g)!.join(' ') : room.code)
      .setFontSize(hosted?28:61).setLetterSpacing(hosted?1:5)
    code.setScale(Math.min(1,370/code.width))
    const ready = session.status === 'ready'
    const waiting = ['connecting','reconnecting'].includes(session.status)
    const full = room.seats.length === room.settings.maxPlayers
    const accepting = !room.locked && !full
    title.setText(!accepting ? full ? 'Room full' : 'Joins paused' : ready ? 'Scan to join!' : 'Phone link')
    if (ready && !link) title.setText(session.practice?'Practice room':'Local room')
    if (ready && link && link !== last) {
      if (s.textures.exists(key)) s.textures.remove(key)
      const canvas = document.createElement('canvas')
      paintCode(canvas,link)
      s.textures.addCanvas(key,canvas)
      qr.setTexture(key).setDisplaySize(286,286)
      last = link
    }
    // A returning phone can reclaim its own seat even when new joins are disabled.
    qr.setVisible(ready && !!link)
    status.setVisible(!ready || !link).setText(waiting ? 'Connecting…' : !ready ? 'Connection offline. Try again.' :
      session.practice ? 'Choose a character on each controller below or beside the TV.' : 'Wi-Fi code unavailable. Open a controller on this computer.')
    help.label.setText(ready ? 'Need help?' : waiting ? 'Please wait' : 'Try again')
    help.enabled(!waiting)
  }
}
