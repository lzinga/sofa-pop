import { Room, host, joinLink, randomKey, type Config, type LobbyModule, type Settings, type Seat } from './net'

/** One TV, one game, one room. Gameplay hooks are supplied by the title. */
export class Session {
  readonly room: Room
  private gateway?: ReturnType<typeof host>
  get practice(){ return !!this.config.onRoom }
  private attempt = 0
  private waiting?: ReturnType<typeof setTimeout>
  private discovery?: AbortController
  private search?: ReturnType<typeof setTimeout>

  private cancelWaiting() {
    clearTimeout(this.waiting)
    clearTimeout(this.search)
    this.discovery?.abort()
    this.discovery = undefined
  }

  private update(state: string) {
    clearTimeout(this.waiting)
    this.status = state
    if(state==='ready') this.config.onRoom?.(this.room.code)
    if (state === 'connecting' || state === 'reconnecting') {
      this.waiting = setTimeout(() => {
        this.discovery?.abort()
        this.status = 'offline'
        this.redraw()
      }, 12000)
    }
    this.redraw()
  }
  status = 'connecting'
  link = ''
  constructor(
    settings: Settings,
    names: string[],
    lobby: LobbyModule,
    private config: Config,
    private redraw: () => void,
    react: (seat: number, motion: string) => void
  ) {
    this.room = new Room(settings, names, lobby.host({ react, refresh: () => this.publish() }),config.mode==='pages'?16:6)
  }

  /** Ask the local server for the phone address. It has none while the Wi-Fi is down. */
  private async find(attempt: number) {
    const discovery = this.discovery = new AbortController()
    const timeout = setTimeout(()=>discovery.abort(),3000)
    try {
      const res=await fetch('/discovery',{cache:'no-store',signal:discovery.signal})
      const origin=res.ok && (await res.json()).origin
      if(origin && attempt===this.attempt) this.link=joinLink(location.href,{...this.config,origin},this.room.code)
    } catch { /* Leave the QR as it is and host local controllers. */ }
    finally {clearTimeout(timeout)}
  }
  /** The server may have restarted, or found the Wi-Fi only now. */
  private async refresh(attempt: number) {
    clearTimeout(this.search)
    const before=this.link
    await this.find(attempt)
    if(attempt!==this.attempt || this.room.ended) return
    if(this.link!==before) this.redraw()
    if(!this.link) this.search=setTimeout(()=>void this.refresh(attempt),5000)
  }

  async connect() {
    if (this.room.ended) return
    if (this.gateway?.resume()) return
    const attempt = ++this.attempt
    this.gateway?.close('replace')
    if (this.status === 'taken' && !this.room.seats.some(seat => !seat.local)) this.room.newCode()
    this.gateway = undefined
    this.cancelWaiting()
    this.link = ''
    this.update('connecting')
    try {
      const cfg = {...this.config}
      if (cfg.mode === 'local') {
        // Discovery is needed for a scannable Wi-Fi link only. Loopback signaling
        // and practice seats work even when mDNS is unavailable.
        if (!this.practice) await this.find(attempt)
      } else this.link=joinLink(location.href,cfg,this.room.code)
      if (attempt !== this.attempt) return
      this.gateway = host(this.room,cfg,this.redraw,state => {
        if (attempt !== this.attempt) return
        this.update(state)
        if (state === 'ready' && cfg.mode === 'local' && !this.practice) void this.refresh(attempt)
      })
    } catch {
      if (attempt !== this.attempt) return
      this.update('offline')
    }
  }

  publish() {
    if (this.gateway) this.gateway.publish()
    else this.redraw()
  }
  add(i: number, name = '') {
    const error = this.room.act(randomKey(),{type:'join',i,name},true)
    if (!error) this.publish()
    return error
  }
  toggleLock() {
    this.room.locked = !this.room.locked
    this.publish()
  }
  renameLocal(seat: Seat, name: string) {
    const error = this.room.renameLocal(seat,name)
    if (!error) this.publish()
    return error
  }
  remove(number: number) {
    if (this.gateway) this.gateway.remove(number)
    else { this.room.remove(number); this.redraw() }
  }
  suspend() {
    if (this.room.ended) return
    this.attempt++
    this.cancelWaiting()
    this.gateway?.close('replace')
    this.gateway = undefined
    this.status = 'reconnecting'
  }
  close() {
    if (this.room.ended) return
    this.attempt++
    this.cancelWaiting()
    this.config.onRoom?.('')
    this.gateway?.close('end')
    this.gateway = undefined
    this.room.close()
  }
}
