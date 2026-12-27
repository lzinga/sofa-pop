import { invite, type Invite } from './invite'
import Peer, { type DataConnection, type PeerOptions } from 'peerjs'
import { Room, randomKey, validCode } from './room'
import { type Config } from './links'
import { relayHost, relayPhone, type RelayLink } from './relay'
export * from './room'
export * from './links'

function prefix(config: Config) {
  return (config.namespace || 'party') + '-v2-'
}
export type LobbyView = ReturnType<Room['view']> & { accepted?: boolean }
export type Message =
  LobbyView | { type: 'error'; message: string } | { type: 'removed' } | { type: 'received'; action: string }
  | { type: 'host'; issue?: string }
/** missing: nobody answers to this code. blocked: the TV is there, but no connection opens. offline: no way to look for it. */
export type ConnectionState = 'ready' | 'closed' | 'missing' | 'blocked' | 'offline' | 'moved' | 'reconnecting' | 'connecting'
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
/** How long a phone waits for a direct connection before it also tries the way through the server. */
const directTime = 4000
/** Without that way, a connection that takes longer is probably blocked. The signalling server reports a missing TV within six seconds. */
const blockedTime = 8000
/** Hosted phones forget a seat that nobody used for this long. */
const seatTime = 7200000

export function host(room: Room, config: Config, render: () => void, status: (s: string) => void,
  peer: Peer | undefined = config.onRoom ? undefined : new Peer(prefix(config) + invite(room.code).route, options(config))) {
  const ticket=invite(room.code)
  const view=(token:string)=>({...room.view(token),code:ticket.route})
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
    for (const [token, c] of links) send(c, { ...view(token), accepted: accepted === token })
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
  const relay = config.mode === 'local' && !config.onRoom ? relayHost(room.code, accept) : undefined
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
          m.code !== ticket.proof ||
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
        else send(c, view(token))
        return
      }
      if (links.get(token) !== c) return
      contact.set(c, Date.now())
      if (m.type === 'ping') {
        send(c, { type: 'pong' })
        return
      }
      // Continuous controls never trigger acknowledgements or room broadcasts.
      if (m.type === 'input') return room.input(token,m.id,m.values)
      if (m.type === 'action') {
        if (!room.round && Date.now() - lastGesture < 100) return
        lastGesture = Date.now()
        const error = room.action(token, m.action, m.value)
        if(room.round && typeof m.action==='string' && m.action.startsWith('draft:'))return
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
      relay?.close()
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
  input: string | Invite,
  config: Config,
  receive: (message: Message) => void,
  status: (s: ConnectionState) => void,
) {
  const code=typeof input==='string'?input:''
  if(typeof input==='string' && !validCode(input,config.mode==='pages'?16:6)) throw Error('Check your code.')
  const ticket=typeof input==='string'?invite(input):input
  if(![ticket.route,ticket.proof].every(v=>/^[a-f0-9]{64}$/.test(v)))throw Error('Invalid invite')
  const key = prefix(config) + ticket.route + (config.controllerId ? ':'+config.controllerId : '')
  let token = randomKey()
  // The tab owns the seat. A copy on the phone lets a new tab take over when the old one is gone.
  const tab = randomKey(8)
  type Claim = { token: string; tab: string; seen: number; used?: number }
  const claimed = () => {
    try { return JSON.parse(localStorage.getItem(key) || 'null') as Claim | null } catch { return null }
  }
  // It holds neither the code nor the proof, and without the proof the token opens nothing.
  const claim = (seen = Date.now()) => {
    try { localStorage.setItem(key, JSON.stringify({ token, tab, seen, used: Date.now() })) } catch {}
  }
  /** Seats of games that ended while this phone was away. */
  function tidy() {
    if (config.mode !== 'pages') return
    try {
      for (const name of Object.keys(localStorage)) {
        if (!name.startsWith(prefix(config)) || !/^[a-f0-9]{64}$/.test(name.slice(prefix(config).length))) continue
        if (!(Date.now() - (JSON.parse(localStorage.getItem(name)!) as Claim).used! < seatTime)) localStorage.removeItem(name)
      }
    } catch {}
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
  tidy()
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
      port.postMessage({type:'hello',token,code:ticket.proof})
    }
    open()
    return {stop,retry:open,send(value:unknown){port.postMessage(value);return true}}
  }
  // Only the local server can pass messages on.
  const relayed = config.mode === 'local'
  let peer: Peer | undefined,
    /** The one connection that has said hello. */
    link: Wire | undefined,
    /** The way through the server, before and after it is chosen. */
    tunnel: RelayLink | undefined,
    fallback: ReturnType<typeof setTimeout> | undefined,
    trying = false,
    closed = false
  /** The relay has worked on this page, or the direct connection opened and then stayed silent. */
  let detour = false,
    suspect = false,
    heard = false
  /** Why it does not work, as far as this phone can tell. */
  let reason: 'blocked' | 'offline' | undefined
  let last = 0,
    nextTry = 0,
    attempts = 0
  function disconnect() {
    clearTimeout(fallback)
    const old = peer, way = tunnel
    trying = false
    peer = link = tunnel = undefined
    way?.close()
    old?.destroy()
  }
  // The room this phone reached last. A tab from an earlier game stops looking for its TV then.
  const began = Date.now(), latest = prefix(config) + 'latest'
  function reached() {
    if (relayed && !document.hidden) try { localStorage.setItem(latest, JSON.stringify({ code:ticket.route, at: Date.now() })) } catch {}
  }
  function outdated() {
    if (!relayed || link?.open || !matchMedia('(pointer: coarse)').matches) return false
    try {
      const now = JSON.parse(localStorage.getItem(latest) || 'null') as { code: string; at: number } | null
      return !!now && now.code !== ticket.route && now.at > began
    } catch { return false }
  }
  /** Another tab took this seat. Two tabs would only keep pushing each other out. */
  function moved() {
    const now = claimed()
    if (!outdated() && (!now || now.token !== token || now.tab === tab)) return false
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
  const looking = () => status(reason === 'blocked' ? reason : attempts >= 2 ? reason ?? 'missing' : attempts ? 'reconnecting' : 'connecting')
  function retry() {
    if (closed || !trying) return
    suspect = relayed && !!link && link !== tunnel && !heard
    disconnect()
    nextTry = Date.now() + Math.min(8000, 1000 * ++attempts)
    looking()
  }
  function open() {
    if (closed) return
    disconnect()
    trying = true
    heard = false
    last = Date.now()
    looking()
    if (detour || suspect) return openTunnel()
    if (relayed) fallback = setTimeout(openTunnel, directTime)
    openDirect()
  }
  /** The first connection to open is the only one that says hello, so there is never a second seat. */
  function adopt(c: Wire) {
    clearTimeout(fallback)
    link = c
    last = Date.now()
    if (c === tunnel) {
      const old = peer
      peer = undefined
      old?.destroy()
    } else {
      const old = tunnel
      tunnel = undefined
      old?.close()
    }
    send(c, { type: 'hello', token, code:ticket.proof })
  }
  function openDirect() {
    const p = (peer = new Peer(options(config)))
    let found = false
    const fail = (e?: { type?: string }) => {
      if (p !== peer || link) return
      if (!relayed) {
        // The server has no TV with this code, or there is no server.
        if (e?.type === 'peer-unavailable') reason = undefined
        else if (!found) reason = 'offline'
        return retry()
      }
      peer = undefined
      p.destroy()
      openTunnel()
    }
    p.on('error', fail)
    p.on('open', () => {
      if (p !== peer || link) return
      found = true
      if (!relayed) fallback = setTimeout(() => {
        reason = 'blocked'
        looking()
      }, blockedTime)
      let c: DataConnection
      // Some phones have no direct connections at all.
      try { c = p.connect(prefix(config) + ticket.route, { serialization: 'binary', reliable: true }) } catch { return fail() }
      const lost = () => link === c ? retry() : fail()
      c.on('open', () => { if (p === peer && !link) adopt(c) })
      c.on('error', lost)
      c.on('close', lost)
      c.on('data', (data) => hear(c, data))
    })
  }
  function openTunnel() {
    clearTimeout(fallback)
    if (!trying || link || tunnel) return
    let way: RelayLink
    try { way = tunnel = relayPhone(code) } catch { return peer ? undefined : retry() }
    way.on('open', () => { if (way === tunnel && !link) adopt(way) })
    way.on('data', (data) => hear(way, data))
    way.on('close', () => {
      if (way !== tunnel) return
      if (link === way || !peer) return retry()
      // The direct connection may still open. Until then keep asking.
      tunnel = undefined
      fallback = setTimeout(openTunnel, 2000)
    })
  }
  function hear(c: Wire, data: unknown) {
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
    reason = undefined
    if (c === tunnel) detour = true
    if (m.type === 'pong') return
    if (m.type === 'lobby' && m.code === ticket.route) {
      if (!heard) reached()
      heard = true
      status('ready')
    }
    if (m.type === 'lobby' || m.type === 'removed' || m.type === 'error' || m.type === 'received' || m.type === 'host')
      receive(data as Message)
  }
  function wake() {
    if (closed || moved()) return
    renew()
    if (document.hidden) return
    if (!trying || Date.now() - last > 12000) open()
    else if (link?.open) send(link, { type: 'ping' })
  }
  renew()
  const timer = setInterval(() => {
    if (moved()) return
    renew()
    if (!trying) {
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
      if (!link?.open) {
        // An attempt that is under way must not start all over.
        if (!trying && Date.now() - last > 1000) open()
        return false
      }
      send(link, value)
      return true
    },
  }
}
