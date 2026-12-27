import type { LiveInputs } from '../live'
import type { Round } from '../BaseRound'
// One instance per game. Only the TV owns it. Tokens are never part of a view.
export type Settings = {
  id: string
  maxPlayers: number
  network?: { capabilities: string[] }
}
export type RoomHooks = {
  privateView?: (seat: number) => unknown
  action?: (seat: number, action: string, value: unknown) => string | undefined
}
export type Seat = {
  number: number
  i: number
  name: string
  online: boolean
  local: boolean
  /** When an offline phone was last heard. */
  lost?: number
}
type Owner = { token: string; seat: Seat }
export type HostButton = 'next' | 'mute' | 'extend' | 'pause' | 'back' | 'skip'
/** The TV buttons that the host's phone mirrors. It holds labels only, never prompts or answers. */
export type HostMenu = {
  /** Names the current screen. Every press has to quote it. */
  id: string
  /** The main button. `why` is a short reason while it is off. */
  next?: { label: string; on: boolean; why?: string }
  early?: boolean
  mute?: string
  extend?: string
  pause?: string
  /** `sure` is the label for the second tap. */
  back?: { label: string; sure: string }
  /** Go on without missing players. */
  skip?: { label: string; sure: string }
}
/** The TV side. `screen` changes whenever a button starts to mean something else. */
export type HostDesk = {
  menu: () => (Omit<HostMenu, 'id'> & { screen: string }) | undefined
  press: (button: HostButton) => void
}
/** How long a host may be offline before somebody else takes over. */
export const hostGrace = 10000
/** A screen this young ignores the host, so a double tap cannot act on two screens. */
export const hostPause = 500
type Command = { type: string; i?: number; name?: string }
const segmenter =
  typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null
export function graphemes(text: string) {
  return segmenter ? Array.from(segmenter.segment(text), p => p.segment) : Array.from(text)
}
export const containsAddress = (value:string) => /(?:\d{1,3}\.){3}\d{1,3}|::|(?:[\da-f]{1,4}:){3,}/i.test(value)
export function playerName(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 512) return null
  const clean = value
    .normalize('NFC')
    .replace(/[\s\u0000-\u001F\u007f-\u009F]+/gu, ' ')
    .replace(/[\u202A-\u202E\u2066-\u2069]/gu, '')
    .trim()
  const length = graphemes(clean).length
  if (length > 24 || containsAddress(clean)) return null
  return clean
}
export const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function randomKey(size = 32) {
  return Array.from(crypto.getRandomValues(new Uint8Array(size)), (x) => alphabet[x % alphabet.length]).join('')
}
export function validCode(code: string, size=6) {
  return code.length === size && [...code].every((c) => alphabet.includes(c))
}
export class Room {
  private owners: Owner[] = []
  /** Every phone that took a seat, in the order they came. It outlives a change of game, but not a removal. */
  private known: string[] = []
  /** The TV is between two games. Phones stay connected and wait. */
  resting = false
  round?: Round
  live?: LiveInputs
  locked = false
  ended = false
  desk?: HostDesk
  /** Replaced in tests. */
  clock = () => Date.now()
  private lead?: Owner
  private screen = ''
  private screens = 0
  private since = -Infinity
  private roomCode: string
  get code() { return this.roomCode }
  newCode() {
    if (!this.ended && !this.guests) this.roomCode = randomKey(this.roomCode.length)
  }
  constructor(
    public settings: Settings,
    private names: string[],
    private hooks: RoomHooks = {},
    codeLength = 6,
  ) { this.roomCode=randomKey(codeLength) }
  /** Phones that belong to this room, whether they have a character right now or not. */
  get guests() { return this.known.length }
  /** The game is over and the next one is not chosen yet. The seats go, the phones stay. */
  rest() {
    this.live = undefined
    this.round = undefined
    this.desk = undefined
    this.lead = undefined
    this.hooks = {}
    this.owners = []
    this.resting = true
  }
  /** Another game in the same room. Everybody picks a character again. */
  change(settings: Settings, names: string[], hooks: RoomHooks = {}) {
    if (this.ended) return
    this.rest()
    this.settings = settings
    this.names = names
    this.hooks = hooks
    this.resting = false
  }
  get seats() {
    return this.owners.map((o) => o.seat).sort((a, b) => a.number - b.number)
  }
  private own(token: string) {
    return this.owners.find((o) => o.token === token)
  }
  /**
   * The longest-seated phone that is online runs the show. Whoever joined first gets it back on return.
   * A short dropout changes nothing.
   */
  private leader() {
    const phones = this.owners.filter(o => !o.seat.local)
    const first = phones.find(o => o.seat.online)
    const lead = this.lead && phones.includes(this.lead) ? this.lead : undefined
    const waiting = !!lead && !lead.seat.online && this.clock() - (lead.seat.lost ?? 0) < hostGrace &&
      !(first && phones.indexOf(first) < phones.indexOf(lead))
    this.lead = waiting ? lead : first ?? lead
    return this.lead
  }
  get host(): Seat | undefined {
    return this.leader()?.seat
  }
  private menu(): HostMenu | undefined {
    const now = this.desk?.menu()
    if (!now) return
    const { screen, ...menu } = now
    if (screen !== this.screen) {
      this.screen = screen
      this.screens++
      this.since = this.clock()
    }
    return { id: String(this.screens), ...menu }
  }
  /** A press from a phone. The TV decides whether that button may be used right now. */
  press(token: string, button: unknown, id: unknown): string | undefined {
    const own = this.own(token)
    if (this.ended || !own?.seat.online || own !== this.leader()) return 'Only the host can do that.'
    const menu = this.menu()
    if (!menu || id !== menu.id || this.clock() - this.since < hostPause) return 'The TV has moved on.'
    if (button === 'next') {
      if (!menu.next?.on) return menu.next?.why || 'Not yet.'
    } else if (button !== 'mute' && button !== 'extend' && button !== 'pause' && button !== 'back' && button !== 'skip' || !menu[button]) return 'Not available now.'
    this.desk!.press(button)
  }
  /** A match is running, so nobody can join. The final scores are a good moment to come in. */
  private get busy() { return !!this.live || !!this.round && !this.round.podium }
  view(token: string) {
    const own = this.own(token)
    const host = own && own === this.leader() ? this.menu() : undefined
    const privateView =
      own && this.settings.network?.capabilities.includes('private')
        ? this.hooks.privateView?.(own.seat.number)
        : undefined
    return {
      type: 'lobby' as const,
      game: this.settings.id,
      code: this.code,
      // A lock keeps strangers out. Whoever was in the last game may always join the next.
      locked: this.locked && !this.known.includes(token) || this.busy,
      playing: this.busy,
      resting: this.resting,
      live: own ? this.live?.id : undefined,
      round: own ? this.round?.view(own.seat.number) : undefined,
      privateView,
      mine: own?.seat.number ?? null,
      // Only the host's own phone gets this. Older phones ignore it.
      host,
      seats: this.seats.map(({ number, i, name, online }) => ({ number, i, name, online })),
    }
  }
  input(token:string,id:unknown,values:unknown){
    if(!this.live || this.live.id!==id)return
    const seat=this.own(token)?.seat
    if(seat?.online)this.live.set(seat.number,values)
  }
  action(token: string, action: unknown, value: unknown) {
    const owner = this.own(token)
    if (
      this.ended ||
      !owner?.seat.online ||
      typeof action !== 'string' ||
      action.length > 40 ||
      !this.settings.network?.capabilities.includes('actions') ||
      !this.hooks.action
    )
      return 'Action unavailable.'
    if (this.live) return 'Use your controller.'
    if (this.round) return this.round.act(owner.seat.number,action,value)
    return this.hooks.action(owner.seat.number, action, value)
  }
  presence(token: string, online: boolean, lost = this.clock()) {
    const own = this.own(token)
    if (!own || own.seat.online === online) return false
    this.live?.set(own.seat.number,[])
    own.seat.online = online
    own.seat.lost = online ? undefined : lost
    return true
  }
  remove(number: number) {
    const index = this.owners.findIndex((o) => o.seat.number === number)
    if (index < 0) return
    const [removed] = this.owners.splice(index, 1)
    this.known = this.known.filter(token => token !== removed.token)
    this.live?.set(number,[])
    return removed.token
  }
  renameLocal(seat: Seat, name: string) {
    const owner = this.owners.find(o => o.seat === seat && o.seat.local)
    if (!owner) return 'Choose a player who joined on the TV.'
    return this.act(owner.token,{type:'rename',name})
  }
  close() {
    this.live = undefined
    this.round = undefined
    this.ended = true
    this.hooks = {}
    this.desk = undefined
    this.lead = undefined
    this.owners = []
    this.known = []
  }
  // The local flag is assigned by the TV, never read from an inbound payload.
  act(token: string, msg: Command, local = false): string | undefined {
    if (this.ended) return 'This game has closed.'
    if (!msg || typeof msg !== 'object') return 'Try that again.'
    if (this.resting) return 'Look at the TV!'
    if (this.live) return 'Wait until the game ends.'
    if (this.round && (this.busy || msg.type !== 'join')) return 'Wait until the round ends.'
    const owner = this.own(token)
    if (msg.type === 'leave') {
      if (owner) this.remove(owner.seat.number)
      return
    }
    const clean = playerName(msg.name)
    if (clean === null) return 'Use a name of up to 24 characters without network addresses.'
    if (msg.type === 'rename' && owner) {
      owner.seat.name = clean || this.names[owner.seat.i]
      return
    }
    if (msg.type !== 'join') return 'Choose a character first.'
    if (owner) return // A lost acknowledgement or double tap must not create a second seat.
    if (this.locked && !this.known.includes(token)) return 'The TV has paused new joins.'
    if (this.owners.length >= this.settings.maxPlayers) return 'All seats are taken.'
    const i = msg.i
    if (typeof i !== 'number' || !Number.isInteger(i) || !this.names[i]) return 'Choose a character.'
    if (this.seats.some((s) => s.i === i)) return 'Someone just picked that one. Choose another.'
    let number = 1
    while (this.seats.some((s) => s.number === number)) number++
    this.owners.push({ token, seat: { number, i, name: clean || this.names[i], online: true, local } })
    if (local) return
    if (!this.known.includes(token)) this.known.push(token)
    // Whoever was here first stays the host in the next game too.
    this.owners.sort((a, b) => this.known.indexOf(a.token) - this.known.indexOf(b.token))
  }
}
