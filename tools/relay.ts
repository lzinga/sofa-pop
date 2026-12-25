import type { IncomingMessage } from 'node:http'
import type { Duplex } from 'node:stream'
import { WebSocketServer, type WebSocket } from 'ws'

/**
 * Carries messages between a phone and the TV when the two cannot open a direct connection.
 * The TV keeps one socket per room for all of its phones. Every binary frame on it starts with the
 * number of the phone. Text frames say that a phone came or went. The server never looks inside a message.
 */
export const relayLimits = {
  /** The largest entry is a picture of 64 KB. */
  message: 256*1024,
  rooms: 8,
  /** Phones in one room, including connections that are just being replaced. */
  phones: 32,
  /** Connections from one phone. Phones on this computer itself are not counted. */
  each: 8,
  /** Data that may wait for a slow phone, and for the TV. */
  waiting: 1024*1024,
  waitingTV: 4*1024*1024,
  /** A socket that stays silent for three beats is dead. */
  beat: 5000
}
type Room = { tv: WebSocket; phones: Map<number,WebSocket>; next: number }
export type Relay = ReturnType<typeof relay>

export function relay(limits = relayLimits) {
  const sockets = new WebSocketServer({noServer:true,clientTracking:false,maxPayload:limits.message})
  const rooms = new Map<string,Room>()
  const missed = new Map<WebSocket,number>()
  const from = new Map<string,number>()
  let timer: NodeJS.Timeout | undefined

  function watch(ws: WebSocket) {
    missed.set(ws,0)
    ws.on('pong',() => missed.set(ws,0))
    ws.on('error',() => ws.terminate())
    ws.on('close',() => missed.delete(ws))
  }
  const tell = (ws: WebSocket,value: object) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(value)) }

  function addTV(code: string,tv: WebSocket) {
    const old = rooms.get(code)
    const room: Room = {tv,phones:new Map(),next:1}
    rooms.set(code,room)
    // Only the TV computer gets here, so this is the same TV after a short drop.
    old?.tv.close(4001)
    for (const phone of old?.phones.values() ?? []) phone.close(4004)
    watch(tv)
    tv.on('message',(data,binary) => {
      const bytes = data as Buffer
      if (rooms.get(code) !== room) return
      if (!binary) {
        try { room.phones.get(JSON.parse(bytes.toString()).close)?.close(4000) } catch { tv.close(1003) }
        return
      }
      const phone = bytes.length > 4 ? room.phones.get(bytes.readUInt32BE(0)) : undefined
      if (phone?.readyState !== phone?.OPEN) return
      if (phone && phone.bufferedAmount > limits.waiting) phone.terminate()
      else phone?.send(bytes.subarray(4))
    })
    tv.on('close',() => {
      if (rooms.get(code) === room) rooms.delete(code)
      for (const phone of room.phones.values()) phone.close(4004)
    })
    tell(tv,{})
  }

  function addPhone(code: string,phone: WebSocket,address: string) {
    const room = rooms.get(code)
    // A refusal is an ordinary close, because browsers report a failed upgrade as an error on the page.
    if (!room) return phone.close(4004)
    if (room.phones.size >= limits.phones || address && (from.get(address) ?? 0) >= limits.each) return phone.close(1013)
    const id = room.next++, head = Buffer.alloc(4)
    head.writeUInt32BE(id)
    room.phones.set(id,phone)
    if (address) from.set(address,(from.get(address) ?? 0)+1)
    watch(phone)
    phone.on('message',(data,binary) => {
      if (!binary) return phone.close(1003)
      if (room.tv.readyState !== room.tv.OPEN || !room.phones.has(id)) return
      if (room.tv.bufferedAmount > limits.waitingTV) phone.terminate()
      else room.tv.send(Buffer.concat([head,data as Buffer]))
    })
    phone.on('close',() => {
      room.phones.delete(id)
      const left = (from.get(address) ?? 1)-1
      if (left) from.set(address,left)
      else from.delete(address)
      tell(room.tv,{close:id})
    })
    tell(room.tv,{open:id})
    tell(phone,{})
  }

  function beat() {
    for (const [ws,count] of missed) {
      if (count >= 3) { ws.terminate(); continue }
      missed.set(ws,count+1)
      if (ws.readyState === ws.OPEN) ws.ping()
    }
    // The page on the TV cannot see pings.
    for (const room of rooms.values()) tell(room.tv,{})
  }
  return {
    start() {
      clearInterval(timer)
      timer = setInterval(beat,limits.beat)
      timer.unref()
    },
    stop() {
      clearInterval(timer)
      for (const ws of [...missed.keys()]) ws.terminate()
    },
    /** The caller has checked the host name and the origin. Returns false to refuse. */
    upgrade(req: IncomingMessage,socket: Duplex,head: Buffer,tvComputer: boolean,loopback: boolean) {
      const query = new URL(req.url ?? '','http://localhost').searchParams
      const code = query.get('room') ?? '', tv = query.has('tv')
      if (!/^[A-HJ-NP-Z2-9]{6}$/.test(code)) return false
      if (tv && (!tvComputer || !rooms.has(code) && rooms.size >= limits.rooms)) return false
      const address = loopback ? '' : req.socket.remoteAddress ?? 'unknown'
      sockets.handleUpgrade(req,socket,head,ws => {
        // Without a listener, an error on a refused socket would stop the server.
        ws.on('error',() => {})
        if (tv) addTV(code,ws)
        else addPhone(code,ws,address)
      })
      return true
    }
  }
}
