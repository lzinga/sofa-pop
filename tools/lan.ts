// Local Wi-Fi mode only. Room state lives in the TV browser in both deployments.
import path from 'node:path'
import http from 'node:http'
import os from 'node:os'
import { randomBytes } from 'node:crypto'
import express from 'express'
import { ExpressPeerServer } from 'peer'
import multicast from 'multicast-dns'

function lanInterface() {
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
          priority: /wi-?fi|wireless/i.test(name) ? 0 : /virtual|vpn|wsl|docker|vEthernet/i.test(name) ? 2 : 1,
        })),
    )
    .sort((a, b) => a.priority - b.priority)[0]
}
function discover(name: string, available: (ready: boolean) => void) {
  const address = lanInterface()?.address
  if (!address) {
    available(false)
    return
  }
  const dns = multicast()
  const record = { name, type: 'A' as const, ttl: 60, flush: true, data: address }
  const announce = () => dns.respond({ answers: [record] })
  dns.on('error', () => available(false))
  dns.on('ready', () => {
    available(true)
    announce()
  })
  dns.on('query', (q) => {
    if (q.questions.some((x) => x.name.toLowerCase() === name && ['A', 'ANY'].includes(x.type))) announce()
  })
  return dns
}
export function localServer(dist: string, advertise = true, setup?: (app:express.Express,server:http.Server)=>void) {
  const app = express(),
    server = http.createServer(app)
  const name = 'sofapop-' + randomBytes(2).toString('hex') + '.local'
  let ready = !advertise
  const dns = advertise
    ? discover(name, (on) => {
        ready = on
      })
    : null
  server.on('close', () => dns?.destroy())
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
    res.locals.tv = loopback && req.hostname === 'localhost'
    if (!res.locals.tv && req.hostname !== name) return res.status(400).send('Use the QR on the TV.')
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-store',
    })
    next()
  })
  app.use('/signal', ExpressPeerServer(server, { path: '/', allow_discovery: false }))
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
    if (!res.locals.tv && ['/index.html', '/studio.html', '/practice.html'].includes(req.path)) return res.sendStatus(404)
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
