import type { ComponentChildren } from 'preact'
import type { StepRound } from './StepRound'

/** Somebody in the closing credits, best first. */
export interface CreditsPerson { seat:number; name:string; place:number; total:number; portrait:ComponentChildren }
/** Pages the TV turns after the final scores, with highlights of the match. Make one with defineCredits. */
export interface Credits<Kept=any> {
  title:string
  /** Runs after every round, while its answers are still there. What it returns is gone once the credits are over. */
  keep(round:StepRound):Kept
  /** One screen each. Style them in round.scss with phase(credits). */
  pages(kept:Kept[],people:CreditsPerson[]):ComponentChildren[]
  /** Seconds per page. Defaults to 9. */
  seconds?:number
}
export const defineCredits=<Kept>(credits:Credits<Kept>)=>credits
