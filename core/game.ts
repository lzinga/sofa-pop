import type { Config, LobbyModule, Settings } from './net'

export interface GameCard {
  id: string
  title: string
  hook: string
  minutes: number[]
  minPlayers: number
  maxPlayers: number
  accent: string
  status: string
}
export interface Character {
  id: string
  name: string
  motion: string
}
export interface LobbyGame extends GameCard, Settings {
  spriteFolder?: string
  role: string
  rounds?: number      // rounds in a match before the final scores
  steps: { icon?:string; title:string; text:string }[]
  scoring?: string
  /** Leaves an extra from src/extras/ out with false, or passes it settings. */
  extras?: Record<string,false | Record<string,unknown>>
  cast: Character[]
  lobby: LobbyModule
  // Choose one of these. play lists its own steps, round writes and votes, live is for direct control.
  play?: import('./steps/step').StepGame
  live?: import('./live').LiveGame
  round?: import("./round").RoundDefinition
}
export function network(namespace?: string): Config {
  const local = location.protocol === 'http:' &&
    (location.hostname === 'localhost' || location.hostname.endsWith('.local'))
  return { mode: local ? 'local' : 'pages', namespace }
}

// Stable IDs are also file names and atlas frame names. The wire protocol uses roster order.
export const gamePath = (id: string) => 'games/' + id
export const castSheet = (id: string) => gamePath(id) + '/art/cast'
export const sheetColumns = (count: number) => Math.min(5, Math.ceil(Math.sqrt(count)))
