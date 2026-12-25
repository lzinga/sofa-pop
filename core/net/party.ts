import Peer, { type DataConnection, type PeerOptions } from 'peerjs'
import { Room, randomKey, validCode } from './room'
import { type Config } from './links'
export * from './room'
export * from './links'

function prefix(config: Config) {
  return (config.namespace || 'party') + '-v1-'
}
export type LobbyView = ReturnType<Room['view']> & { accepted?: boolean }
export type Message =
  LobbyView | { type: 'error'; message: string } | { type: 'removed' } | { type: 'received'; action: string }
  | { type: 'host'; issue?: string }
export type ConnectionState = 'ready' | 'closed' | 'missing' | 'moved' | 'reconnecting' | 'connecting'
function options(config: Config): PeerOptions {
  return config.mode === 'local'
    ? {
        host: location.hostname,
        port: Number(location.port) || 80,
        path: '/signal',
        secure: false,
        config: { iceServers: [] },
        debug: 0,
      }
    : { secure: true, debug: 0 }
}
// Reliable PeerJS data channels carry room snapshots and private actions.
type Wire = Pick<DataConnection,'open'|'send'|'close'>
function send(link: Wire, value: unknown) {
  if (!link.open) return
  try {
    Promise.resolve(link.send(value)).catch(() => link.close())
  } catch {
    link.close()
  }
}

/** A phone that has not said hello by then gives up its place in the queue. Phones retry after 12 seconds. */
const helloTime = 15000
/** Signalling that is neither open nor closed for this long is stuck. */
const stuckTime = 6000

export function host(room: Room, config: Config, render: () => void, status: (s: string) => void,
  peer: Peer | undefined = config.onRoom ? undefined : new Peer(prefix(config) + room.code, options(config))) {
  const links = new Map<string, Wire>()
  const pending = new Set<Wire>()
  const contact = new Map<Wire, number>()
  const drops = new Map<Wire, () => void>()
  let stopped = false
  // The server can take back a returning TV without saying so. Then the peer never opens again.
  let opened = false
  let limbo = 0
  let shown: number | undefined
  function publish(accepted?: string) {
    if (stopped) return
    shown = room.host?.number
    render()
    for (const [token, c] of links) send(c, { ...room.view(token), accepted: accepted === token })
  }
  const resume = () => {
    if (!peer) return !stopped
    if (stopped || peer.destroyed) return false
    if (peer.disconnected) {
      status('reconnecting')
      try { peer.reconnect() } catch { status('offline') }
    } else if (peer.open) status('ready')
    else if (opened) peer.disconnect() // The timer reconnects. The phones keep their channels.
    else return false
    return true
  }
  peer?.on('open', () => {
    opened = true
    limbo = 0
    if (!stopped) status('ready')
  })
  peer?.on('disconnected', () => {
    if (!stopped) status('reconnecting')
  })
  peer?.on('error', (e) => {
    if (!stopped && e.type !== 'peer-unavailable') status(e.type === 'unavailable-id' ? 'taken' : 'offline')
  })
  peer?.on('connection', accept)
  function local(event:MessageEvent) {
    if(event.origin!==location.origin || event.data?.practice!==room.code || !event.ports[0])return
    const port=event.ports[0]
    const wire={
      open:true, serialization:'binary',
      send(value:unknown){port.postMessage(value)},
      close(){if(wire.open){wire.open=false;port.close();drop()}},
      on(name:string,cb:(data:unknown)=>void){
        if(name==='data')port.onmessage=e=>e.data===null?wire.close():cb(e.data)
        if(name==='close')drop=()=>cb(undefined)
      }
    }
    let drop:()=>void=()=>{}
    accept(wire)
  }
  if(!peer){
    window.addEventListener('message',local)
    queueMicrotask(()=>{if(!stopped)status('ready')})
  }
  function accept(c:Wire & {serialization:string;on(name:'close'|'error'|'data',callback:(value?:unknown)=>void):unknown}) {
    if (stopped || pending.size >= 16 || links.size >= 24 || c.serialization !== 'binary') {
      c.close()
      return
    }
    pending.add(c)
    contact.set(c, Date.now())
    let token = '',
      lastAction = 0,
      lastGesture = 0
    function drop() {
      const heard = contact.get(c)
      pending.delete(c)
      contact.delete(c)
      drops.delete(c)
      if (links.get(token) === c) {
        links.delete(token)
        if (room.presence(token, false, heard)) publish()
      }
    }
    drops.set(c, drop)
    c.on('close', drop)
    c.on('error', () => {
      drop()
      c.close()
    })
    c.on('data', (data) => {
      if (stopped || !contact.has(c) || !data || typeof data !== 'object') return
      const m = data as Record<string, unknown>
      if (!token) {
        if (
          m.type !== 'hello' ||
          m.code !== room.code ||
          typeof m.token !== 'string' ||
          !/^[A-Z2-9]{32}$/.test(m.token)
        ) {
          drop()
          c.close()
          return
        }
        token = m.token
        pending.delete(c)
        const previous = links.get(token)
        links.set(token, c)
        if (previous && previous !== c) previous.close()
        if (room.presence(token, true)) publish()
        else send(c, room.view(token))
        return
      }
      if (links.get(token) !== c) return
      contact.set(c, Date.now())
      if (m.type === 'ping') {
        send(c, { type: 'pong' })
        return
      }
      if (m.type === 'action') {
        if (!room.round && Date.now() - lastGesture < 100) return
        lastGesture = Date.now()
        const error = room.action(token, m.action, m.value)
        if (!error && room.round) publish()
        send(c, error ? { type: 'error', message: error } : { type: 'received', action: m.action })
        return
      }
      if (m.type === 'host') {
        // A press publishes by itself, because it runs the TV's own button.
        send(c, { type: 'host', issue: room.press(token, m.press, m.id) })
        return
      }
      if (Date.now() - lastAction < 100) {
        send(c, { type: 'error', message: 'Give it a moment, then try again.' })
        return
      }
      lastAction = Date.now()
      const problem = room.act(token, data as Parameters<Room['act']>[1])
      if (problem) {
        // Nothing changed for the room, so losing a race for a character must not block the next pick.
        lastAction = 0
        send(c, { type: 'error', message: problem })
      } else publish(token)
    })
  }
  const timer = setInterval(() => {
    // The host has been away for too long, so somebody else takes over.
    if (room.host?.number !== shown) publish()
    if (peer?.disconnected && !peer.destroyed) {
      try {
        peer.reconnect()
      } catch {
        /* Another reconnect is underway. */
      }
      limbo = 0
    } else if (opened && peer && !peer.open && !peer.destroyed) {
      limbo ||= Date.now()
      if (Date.now() - limbo > stuckTime) {
        limbo = 0
        peer.disconnect()
      }
    }
    if(!peer)return
    for (const [c, t] of contact) if (Date.now() - t > (pending.has(c) ? helloTime : 20000)) {
      // A connection that never opened does not report that it closed.
      drops.get(c)?.()
      c.close()
    }
  }, 2500)
  return {
    publish, resume,
    remove(number: number) {
      const token = room.remove(number)
      if (token && links.has(token)) send(links.get(token)!, { type: 'removed' })
      publish()
    },
    // Only a deliberate end may tell controllers to forget their seat tokens.
    close(reason: 'replace' | 'end') {
      if (stopped) return
      stopped = true
      clearInterval(timer)
      for (const [token,c] of links) {
        if (reason === 'end') send(c,{ type:'closed' })
        else room.presence(token,false)
      }
      window.removeEventListener('message',local)
      if(!peer) for (const c of [...contact.keys()]) c.close()
      contact.clear()
      drops.clear()
      links.clear()
      pending.clear()
      if (reason === 'end') setTimeout(() => peer?.destroy(),250)
      else peer?.destroy()
    },
  }
}

export function controller(
  code: string,
  config: Config,
  receive: (message: Message) => void,
  status: (s: ConnectionState) => void,
) {
  if (!validCode(code)) throw Error('Check your code.')
  const key = prefix(config) + code + (config.controllerId ? ':'+config.controllerId : '')
  let token = randomKey()
  // The tab owns the seat. A copy on the phone lets a new tab take over when the old one is gone.
  const tab = randomKey(8)
  type Claim = { token: string; tab: string; seen: number }
  const claimed = () => {
    try { return JSON.parse(localStorage.getItem(key) || 'null') as Claim | null } catch { return null }
  }
  const claim = (seen = Date.now()) => {
    try { localStorage.setItem(key, JSON.stringify({ token, tab, seen })) } catch {}
  }
  /**
   * On a phone only the tab on screen holds the seat. Scanning the code again then continues in the new tab.
   * Several tabs next to each other on a computer stay separate players.
   */
  const renew = () => claim(document.hidden && matchMedia('(pointer: coarse)').matches ? 0 : Date.now())
  const forget = () => {
    try {
      sessionStorage.removeItem(key)
      if (!config.connectLocal && claimed()?.tab === tab) localStorage.removeItem(key)
    } catch {}
  }
  try {
    const old = config.connectLocal ? null : claimed()
    // A tab that is still in use keeps its seat, and this one is somebody else.
    const free = old && /^[A-Z2-9]{32}$/.test(old.token) && Math.abs(Date.now() - old.seen) > 5000 ? old.token : ''
    token = sessionStorage.getItem(key) || free || token
    sessionStorage.setItem(key, token)
  } catch {}
  // Same-device practice uses a private port per phone and the same TV rules.
  const connectLocal=config.connectLocal
  if(connectLocal){
    let port:MessagePort
    function stop(){port?.postMessage(null);port?.close()}
    function open(){
      stop()
      status('connecting')
      const {port1,port2}=new MessageChannel()
      port=port1
      port.onmessage=({data})=>{
        if(data.type==='closed'){
          stop()
          forget()
          status('closed')
        }else{
          if(data.type==='lobby')status('ready')
          receive(data)
        }
      }
      connectLocal!(code,port2)
      port.postMessage({type:'hello',token,code})
    }
    open()
    return {stop,retry:open,send(value:unknown){port.postMessage(value);return true}}
  }
  let peer: Peer | undefined,
    link: DataConnection | undefined,
    closed = false
  let last = 0,
    nextTry = 0,
    attempts = 0
  function disconnect() {
    const old = peer
    peer = link = undefined
    old?.destroy()
  }
  /** Another tab took this seat. Two tabs would only keep pushing each other out. */
  function moved() {
    const now = claimed()
    if (!now || now.token !== token || now.tab === tab) return false
    stop()
    status('moved')
    return true
  }
  function stop() {
    closed = true
    // Free for the next tab at once.
    if (claimed()?.tab === tab) claim(0)
    clearInterval(timer)
    disconnect()
    removeEventListener('online', wake)
    document.removeEventListener('visibilitychange', wake)
  }
  function retry() {
    if (closed || !peer) return
    disconnect()
    nextTry = Date.now() + Math.min(8000, 1000 * ++attempts)
    status(attempts >= 2 ? 'missing' : 'reconnecting')
  }
  function open() {
    if (closed) return
    disconnect()
    last = Date.now()
    status(attempts >= 2 ? 'missing' : attempts ? 'reconnecting' : 'connecting')
    const p = (peer = new Peer(options(config)))
    p.on('error', () => {
      if (p === peer && !link?.open) retry()
    })
    p.on('open', () => {
      if (p !== peer || link) return
      const c = (link = p.connect(prefix(config) + code, { serialization: 'binary', reliable: true }))
      c.on('open', () => send(c, { type: 'hello', token, code }))
      c.on('error', () => {
        if (link === c) retry()
      })
      c.on('close', () => {
        if (link === c) retry()
      })
      c.on('data', (data) => {
        if (link !== c || !data || typeof data !== 'object') return
        const m = data as { type: string; code?: string }
        if (m.type === 'closed') {
          forget()
          stop()
          status('closed')
          return
        }
        last = Date.now()
        attempts = 0
        if (m.type === 'pong') return
        if (m.type === 'lobby' && m.code === code) status('ready')
        if (m.type === 'lobby' || m.type === 'removed' || m.type === 'error' || m.type === 'received' || m.type === 'host')
          receive(data as Message)
      })
    })
  }
  function wake() {
    if (closed || moved()) return
    renew()
    if (document.hidden) return
    if (!peer || Date.now() - last > 12000) open()
    else if (link?.open) send(link, { type: 'ping' })
  }
  renew()
  const timer = setInterval(() => {
    if (moved()) return
    renew()
    if (!peer) {
      if (Date.now() >= nextTry) open()
      return
    }
    if (Date.now() - last > 12000) {
      retry()
      return
    }
    if (link?.open) send(link, { type: 'ping' })
  }, 2500)
  addEventListener('online', wake)
  document.addEventListener('visibilitychange', wake)
  open()
  return {
    stop,
    retry: open,
    send(value: unknown) {
      if (!link?.open) return false
      send(link, value)
      return true
    },
  }
}
