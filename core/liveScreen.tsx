import { useLayoutEffect, useRef } from 'preact/hooks'
import { LiveInputs, type LiveGame } from './live'
import { menu } from './menu/menu'
import { Button } from './menu/parts'
import { randomKey, type HostButton } from './net/room'
import type { Session } from './Session'

/** Gives a live game the whole TV. */
export function liveScreen(session:Session,game:LiveGame) {
  const {room} = session
  let exit:(()=>void)|undefined
  function start() {
    if (room.live || room.round) return
    const inputs = room.live = new LiveInputs(randomKey())
    exit = () => {
      if (room.live !== inputs) return
      close()
      // The game clears up as its element goes away.
      menu.dismiss()
      session.publish()
    }
    menu.open('Playing',<Live game={game} players={room.seats} read={inputs.read} finish={exit}/>,exit)
    session.publish()
  }
  function close() {
    room.live = undefined
    exit = undefined
  }
  return {
    start,close,
    menu:() => room.live && {screen:room.live.id,back:{label:'Return to lobby',sure:'End this game?'}},
    press(button:HostButton) { if (button === 'back') exit?.() }
  }
}

type Props = Omit<Parameters<LiveGame['tv']>[0],'root'|'frame'> & {game:LiveGame}
function Live({game,players,read,finish}:Props) {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const steps = new Set<(ms:number)=>void>()
    let last = performance.now()
    let timer = requestAnimationFrame(function next(now) {
      timer = requestAnimationFrame(next)
      for (const step of steps) step(Math.max(0,now-last))
      last = now
    })
    const stop = game.tv({root:root.current!,players,read,finish,frame:step => { steps.add(step) }})
    return () => { cancelAnimationFrame(timer); stop?.() }
  },[])
  return <section class="live">
    <div ref={root}/>
    <Button onClick={finish}>Back to lobby</Button>
  </section>
}
