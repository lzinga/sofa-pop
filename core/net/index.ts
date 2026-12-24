import type { RoomHooks } from './room'

// A title supplies the rules. Only the TV chooses the sender and recipients.
export interface LobbyDisplay {
  react(seat: number, motion: string): void
  refresh(): void
}
export interface PhoneButton {
  label: string
  action: string
  value: unknown
  cooldownMs?: number
}
export interface LobbyModule {
  host(display: LobbyDisplay): RoomHooks
  buttons(seat: number, privateView: unknown): PhoneButton[]
}

export * from './party'
