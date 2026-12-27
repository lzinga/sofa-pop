import type { RoundEffect } from './feedback'
import type { LobbyGame } from './game'

/**
 * What a phone can react to. Everybody asked the same thing hears the same moment, so none may hint at a secret role.
 * question: something to answer. hurry: ten seconds left without an answer. win: first place in the match.
 */
export type PhoneMoment = 'join'|'question'|'hurry'|'sent'|'refused'|'result'|'win'
/** Settings from extras in game.json. */
export type Options = Record<string,unknown>
export interface PhoneContext { game:LobbyGame; options:Options }
export interface TVContext extends PhoneContext {
  /** The screen of the round. Anything added to it goes away with the screen. Use position:absolute. */
  root:HTMLElement
  /** False if somebody turned animations off. */
  motion:boolean
  /** Whose answer arrived, as a position in the cast. Only with sent, voted and allIn. */
  actor?:number
}
/**
 * Something that joins in with every game: vibration, confetti, lights. Each file in src/extras/ is one extra.
 * Add the file to add it, delete the file to remove it. Phones load it too, so keep Phaser and Tone out.
 */
export interface Extra {
  /** With a label, players get a switch for it on their phone. */
  label?:string
  /** Whether this phone can do it at all. */
  available?():boolean
  phone?(moment:PhoneMoment,context:PhoneContext):void
  /** May return a function that runs when the screen changes. */
  tv?(moment:RoundEffect,context:TVContext):void | (()=>void)
}

let all:Record<string,Extra>={}
/** Called once when a page starts, with the list that tools/register.ts writes. */
export const useExtras=(extras:Record<string,Extra>)=>{ all=extras }

/** The extras a game plays with. All of them, unless its game.json says "extras":{"vibration":false}. */
export const extrasFor=(game:LobbyGame)=>Object.entries(all)
  .filter(([id])=>game.extras?.[id]!==false)
  .map(([id,extra])=>({id,extra,options:(game.extras?.[id] || {}) as Options}))

const key='sofapop-extras-off'
function off():string[] {
  try {
    const saved=JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(saved)?saved:[]
  } catch { return [] }
}
function careful<T>(id:string,run:()=>T):T | undefined {
  try { return run() } catch(e) { console.warn('The extra '+id+' failed.',e) }
}

export function onPhone(game:LobbyGame,moment:PhoneMoment) {
  const quiet=off()
  for(const {id,extra,options} of extrasFor(game))
    if(extra.phone && !quiet.includes(id)) careful(id,()=>{ if(extra.available?.() ?? true) extra.phone!(moment,{game,options}) })
}
/** Returns a function that clears up after all of them. */
export function onTV(game:LobbyGame,moment:RoundEffect,root:HTMLElement,motion:boolean,actor?:number) {
  const cleanups=extrasFor(game).map(({id,extra,options})=>{
    const clean=careful(id,()=>extra.tv?.(moment,{game,options,root,motion,actor}))
    return ()=>{ if(clean) careful(id,clean) }
  })
  return ()=>cleanups.forEach(clean=>clean())
}
/** The switches for this phone. */
export const switches=(game:LobbyGame)=>extrasFor(game)
  .filter(({id,extra})=>extra.label && extra.phone && (careful(id,()=>extra.available?.() ?? true) ?? false))
  .map(({id,extra})=>({
    id,label:extra.label!,on:!off().includes(id),
    toggle() {
      const now=off()
      try { localStorage.setItem(key,JSON.stringify(now.includes(id)?now.filter(n=>n!==id):[...now,id])) } catch { /* On again after a reload. */ }
    }
  }))
