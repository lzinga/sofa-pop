import type { Round } from './BaseRound'
import type { RoundEffect } from './feedback'
import type { Cue } from './Announcer'
import type { LobbyGame } from './game'
import type { MusicState } from './audio'
import type { Seat } from './net'
import type { RoundSound } from './RoundScreen'

/** What RoundScreen offers to the part that draws a kind of round. */
export interface Stage {
  readonly game:LobbyGame
  readonly sound:RoundSound
  readonly root:HTMLElement
  /** The round of the match, from one. */
  readonly number:number
  readonly paused:boolean
  /** Seconds until the main button presses itself. */
  readonly left:number
  /** The screen on the TV. It is also data-phase for styles. */
  phase:string
  /** The text of the main button. */
  label:string
  /** Run once when this screen is cleared. */
  cleanups:(()=>void)[]
  /** Clear the TV and start a new screen. */
  heading(r:Round,step:string,title:string):HTMLElement
  buttons(text:string):void
  /** Press the main button after this many seconds. Zero waits for the players or the host. */
  beat(seconds:number):void
  timer(r:Round):void
  /** People start a new input, so nobody has kept the others waiting yet. */
  fresh():void
  /** Draw again without telling the phones. */
  refresh():void
  /** Add a finished round to the match. */
  record(r:Round):void
  cols(n:number):string
  moving():boolean
  effect(event:RoundEffect,actor?:number):void
  say(moment:string,cue?:Cue):void
  /** Dip the music. */
  quiet(on:boolean):void
  /** Something on the TV makes its own noise: the band dips and the announcer lets it speak. */
  listen(on:boolean):void
}

/** Draws one kind of round. RoundScreen does the rules, brief, clock, host controls and final scores. */
export interface Show<R extends Round=Round> {
  /** Rounds in a match for this many players. */
  length(players:number):number
  deal(players:Seat[],id:number,turn:number,seated:Seat[]):R
  /** The main button. Returns false if there is nothing to move on to. */
  go(r:R):boolean
  /** Bring the TV up to date. Called on every change once the brief is over. */
  update(r:R):void
  message(r:R,ready:boolean,late?:string,count?:string):string
  /** What the music plays to. */
  mood(r:R):MusicState
  /** Everybody has answered. Returns the seconds before the TV moves on. */
  complete(r:R):number
  /** Changes whenever the main button starts to mean something else. */
  key(r:R):unknown
  /** The screen is about to be cleared. */
  clear():void
  /** The host went on without somebody during this step. */
  excused?(r:R):void
  /** The cards perform by themselves, so nobody talks over them. */
  performing?(r:R):boolean
  volume?():void
  /** The final scores are up, or the match is over. */
  cleanup?(r?:R):void
}
