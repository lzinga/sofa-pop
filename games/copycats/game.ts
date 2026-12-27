import { round } from './round'
import manifest from './game.json'
import type { LobbyGame } from '../../core/game'
import type { LobbyModule } from '../../core/net'

const reactions = [
  { value: 'sideEye', label: 'Side eye' },
  { value: 'gasp', label: 'Gasp' },
  { value: 'cheer', label: 'Cheer' },
]
const cooldownMs = 1600
const lobby: LobbyModule = {
  host(tv) {
    const last = new Map<number, number>()
    return {
      privateView: () => ({ canReact: true }),
      action(seat, action, value) {
        if (action !== 'react' || typeof value !== 'string' || !reactions.some(r => r.value === value))
          return 'Choose a reaction for your cat.'
        const now = Date.now()
        if (now - (last.get(seat) ?? 0) < cooldownMs) return
        last.set(seat, now)
        tv.react(seat, value)
      },
    }
  },
  buttons(_seat, state) {
    if (!state || typeof state !== 'object' || !('canReact' in state) || !state.canReact) return []
    return reactions.map(r => ({...r, action: 'react', cooldownMs}))
  },
}

export const game = { ...manifest, lobby, play: round } satisfies LobbyGame
