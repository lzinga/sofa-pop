import { invite } from './invite'
import { util } from 'peerjs'

/**
 * Local mode only. A phone that cannot reach the TV directly talks to it through the server that both
 * have loaded the page from. Messages are packed like on a direct connection.
 */
const address = (code: string,tv: boolean) => 'ws://'+location.host+'/relay?room='+invite(code).route+(tv ? '&tv=1' : '')
type Handler = (value?: unknown) => void

/** Looks like a PeerJS connection to both ends. */
export class RelayLink {
  open = false
  readonly serialization = 'binary'
  private done = false
  private handlers: Partial<Record<'open'|'close'|'error'|'data',Handler>> = {}
  constructor(private post: (data: ArrayBuffer) => void,private shut: () => void) {}
  on(name: 'open'|'close'|'error'|'data',handler: Handler) { this.handlers[name] = handler }
  start() {
    if (this.done || this.open) return
    this.open = true
    this.handlers.open?.()
  }
  send(value: unknown): void | Promise<void> {
    const data = util.pack(value as Parameters<typeof util.pack>[0])
    if (data instanceof Promise) return data.then(d => { if (this.open) this.post(d as ArrayBuffer) })
    this.post(data as ArrayBuffer)
  }
  take(data: ArrayBuffer) {
    if (!this.open) return
    let value: unknown
    try { value = util.unpack(data) } catch { return this.close() }
    this.handlers.data?.(value)
  }
  close() {
    if (this.done) return
    this.done = true
    this.open = false
    this.shut()
    this.handlers.close?.()
  }
}

export function relayPhone(code: string) {
  const ws = new WebSocket(address(code,false))
  ws.binaryType = 'arraybuffer'
  const link = new RelayLink(data => ws.send(data),() => ws.close())
  ws.onmessage = ({data}) => {
    // The first text frame says that the TV is there.
    if (typeof data === 'string') link.start()
    else link.take(data)
  }
  ws.onclose = () => link.close()
  return link
}

/** The server sends something every five seconds. */
const silence = 16000

/** Keeps the TV registered for its room, also after a restart of the server. */
export function relayHost(code: string,accept: (link: RelayLink) => void) {
  const links = new Map<number,RelayLink>()
  let socket: WebSocket | undefined, heard = 0
  function lose() {
    const old = socket
    socket = undefined
    old?.close()
    for (const link of [...links.values()]) link.close()
    links.clear()
  }
  function open() {
    lose()
    heard = Date.now()
    const ws = socket = new WebSocket(address(code,true))
    ws.binaryType = 'arraybuffer'
    const post = (data: string | Uint8Array<ArrayBuffer>) => { if (ws === socket && ws.readyState === 1) ws.send(data) }
    ws.onmessage = ({data}) => {
      if (ws !== socket) return
      heard = Date.now()
      if (typeof data !== 'string') {
        if (data.byteLength > 4) links.get(new DataView(data).getUint32(0))?.take(data.slice(4))
        return
      }
      const note = JSON.parse(data) as {open?: number; close?: number}
      if (note.close) links.get(note.close)?.close()
      const id = note.open
      if (!id) return
      const link = new RelayLink(packed => {
        const frame = new Uint8Array(4+packed.byteLength)
        new DataView(frame.buffer).setUint32(0,id)
        frame.set(new Uint8Array(packed),4)
        post(frame)
      },() => {
        links.delete(id)
        post(JSON.stringify({close:id}))
      })
      links.set(id,link)
      link.start()
      accept(link)
    }
    ws.onclose = () => { if (ws === socket) lose() }
  }
  const timer = setInterval(() => {
    if (!socket || Date.now()-heard > silence) open()
  },1500)
  open()
  return {
    close() {
      clearInterval(timer)
      lose()
    }
  }
}
