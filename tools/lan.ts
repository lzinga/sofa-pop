// Local Wi-Fi mode only. Room state lives in the TV browser in both deployments.
import path from 'node:path'
import http from 'node:http'
import os from 'node:os'
import { randomBytes } from 'node:crypto'
import { createSocket } from 'node:dgram'
import { readFileSync, writeFileSync } from 'node:fs'
import express from 'express'
import { ExpressPeerServer } from 'peer'
import multicast from 'multicast-dns'
import { WebSocketServer } from 'ws'
import { relay } from './relay'

type Lan = { address: string; scope?: number }
function lanInterface(): Lan | undefined {
  return Object.entries(os.networkInterfaces())
    .flatMap(([name, list]) =>
      (list || [])
        .filter(
          (a) =>
            !a.internal &&
            a.family === 'IPv4' &&
            /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address),
        )
        .map((a) => ({
          address: a.address,
          // Set when the same network also speaks IPv6.
          scope: list?.find((b) => b.family === 'IPv6' && b.scopeid)?.scopeid,
          priority: /wi-?fi|wireless/i.test(name) ? 0 : /virtual|vpn|wsl|docker|vEthernet/i.test(name) ? 2 : 1,
        })),
    )
    .sort((a, b) => a.priority - b.priority)[0]
}

type Question = { name: string; type: string }
/**
 * What to say when somebody looks up a name. Many Android phones ask from an ordinary port and only accept
 * a direct reply with the same id. They also ask for an IPv6 address and wait about four seconds unless
 * they hear at once that there is none.
 */
export function answer(q: { id?: number; questions?: Question[] }, port: number, name: string, address: string) {
  const asked = (q.questions || []).filter((x) => x.name.toLowerCase() === name)
  const known = asked.find((x) => ['A', 'ANY'].includes(x.type))
  const question = known ?? asked.find((x) => ['AAAA', 'UNKNOWN_65'].includes(x.type))
  return {
    announce: !!known,
    direct: question && port !== 5353
      ? { id: q.id, questions: [question], answers: known ? [{ name: known.name, type: 'A' as const, ttl: 10, data: address }] : [] }
      : undefined,
  }
}
type Responder = ReturnType<typeof multicast>
/** Advertise the name on one network, over IPv4 and, where possible, IPv6. */
function advertiser(name: string, { address, scope }: Lan, available: (ready: boolean) => void) {
  const record = { name, type: 'A' as const, ttl: 60, flush: true, data: address }
  const all: Responder[] = []
  let timers: NodeJS.Timeout[] = []
  function serve(dns: Responder, state: (ready: boolean) => void) {
    all.push(dns)
    const announce = () => dns.respond({ answers: [record] })
    dns.on('error', () => state(false))
    dns.on('ready', () => {
      state(true)
      // Wi-Fi may lose one, and phones may still remember an older address.
      announce()
      timers.push(...[1000, 2500].map((ms) => setTimeout(announce, ms)))
    })
    dns.on('query', (q, from) => {
      const { announce: known, direct } = answer(q as Parameters<typeof answer>[0], from.port, name, address)
      if (known) announce()
      if (direct) dns.respond(direct as Parameters<Responder['respond']>[0], from)
    })
  }
  // Without the interface the answers can leave through a VPN instead of the Wi-Fi.
  serve(multicast({ interface: address }), available)
  if (scope) {
    try {
      // Android asks over IPv6 first. This is only a shortcut, so its errors change nothing.
      const socket = createSocket({ type: 'udp6', reuseAddr: true, ipv6Only: true })
      serve(multicast({ type: 'udp6', ip: 'ff02::fb', interface: '::%' + scope, bind: '::', socket } as Parameters<typeof multicast>[0]), () => {})
    } catch { /* IPv4 still works. */ }
  }
  return () => {
    timers.forEach(clearTimeout)
    timers = []
    for (const dns of all) try { dns.destroy() } catch { /* It never opened. */ }
  }
}
type Advertiser = typeof advertiser
/** Follows the laptop when it sleeps, changes Wi-Fi or gets another address. */
export function discover(name: string, available: (ready: boolean) => void, find = lanInterface, start: Advertiser = advertiser, every = 4000) {
  let current = '', stop: (() => void) | undefined
  function look() {
    const lan = find(), key = lan ? lan.address + '%' + (lan.scope ?? '') : ''
    if (key && key === current) return
    stop?.()
    stop = undefined
    available(false)
    current = key
    if (!lan) return
    stop = start(name, lan, (ready) => {
      if (current !== key) return
      available(ready)
      // Try again on the next look.
      if (!ready) current = ''
    })
  }
  look()
  const timer = setInterval(look, every)
  return { destroy() { clearInterval(timer); current = 'closed'; stop?.() } }
}
/** The same name after a restart, so the QR on the TV and open phone tabs keep working. */
export function savedName(file: string) {
  const fresh = randomBytes(2).toString('hex')
  try {
    const old = readFileSync(file, 'utf8').trim()
    if (/^[a-f0-9]{4}$/.test(old)) return old
  } catch { /* The first start. */ }
  try { writeFileSync(file, fresh + '\n') } catch { /* The name changes next time. */ }
  return fresh
}
/** The computer that runs the TV page, also when that page comes through a tunnel. */
const isLoopback = (req: http.IncomingMessage) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
const isTV = (req: http.IncomingMessage, hostname: string | undefined) => hostname === 'localhost' && isLoopback(req)
export function localServer(dist: string, advertise = true, setup?: (app:express.Express,server:http.Server)=>void) {
  const app = express(),
    server = http.createServer(app)
  const name = 'sofapop-' + (advertise ? savedName(path.resolve(__dirname, '../tv-name.local')) : randomBytes(2).toString('hex')) + '.local'
  let ready = !advertise
  const dns = advertise
    ? discover(name, (on) => {
        ready = on
      })
    : null
  server.on('close', () => dns?.destroy())
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.locals.tv = isTV(req, req.hostname)
    if (!res.locals.tv && req.hostname !== name) return res.status(400).send('Use the QR on the TV.')
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-store',
    })
    next()
  })
  // Two kinds of sockets share this server, so one place checks and sorts them.
  let signal: WebSocketServer
  app.use('/signal', ExpressPeerServer(server, {
    path: '/', allow_discovery: false,
    createWebSocketServer: ({ path }) => (signal = new WebSocketServer({ noServer: true, path })),
  }))
  const detour = relay()
  server.on('listening', detour.start)
  server.on('close', detour.stop)
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => socket.destroy())
    const host = (req.headers.host ?? '').toLowerCase(), hostname = host.replace(/:\d+$/, '')
    const tv = isTV(req, hostname), path = (req.url ?? '').split('?')[0]
    const known = (tv || hostname === name) && req.headers.origin?.toLowerCase() === 'http://' + host
    if (known && path === '/relay' && detour.upgrade(req, socket, head, tv, isLoopback(req))) return
    if (known && path.startsWith('/signal/')) return signal.handleUpgrade(req, socket, head, ws => signal.emit('connection', ws, req))
    socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')
  })
  app.get('/discovery', (req, res) => {
    if (!res.locals.tv) return res.sendStatus(404)
    const address = server.address()
    res.json({
      origin:
        ready && address && typeof address === 'object' ? 'http://' + name + ':' + address.port + '/' : null,
    })
  })
  app.use((req, res, next) => {
    if (!res.locals.tv && req.path === '/') return res.sendFile(path.join(dist, 'phone.html'))
    if (!res.locals.tv && (['/index.html', '/studio.html', '/practice.html'].includes(req.path) || req.path.startsWith('/screens'))) return res.sendStatus(404)
    next()
  })
  setup?.(app,server)
  app.use(express.static(dist, { index: 'index.html', redirect: false }))
  app.use((_req, res) => res.status(404).send('Scan the code for this game.'))
  const fail: express.ErrorRequestHandler = (_err, _req, res, _next) => {
    res.status(400).send('Check the game link and try again.')
  }
  app.use(fail)
  return server
}
