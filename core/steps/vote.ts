import { buttons } from './choice'
import { defineStep, showQuestion, type Question } from './step'

/** Leave the player's own seat out of entries. */
export interface Ballot extends Question { entries:{seat:number; label:string}[] }

/** Vote for a player. The answer is their seat. A missed vote stays missing. */
export function voteStep({seconds}:{seconds:number}) {
  return defineStep<Ballot,number>({
    seconds,
    valid:(answer,{entries}):answer is number=>entries.some(e=>e.seat===answer),
    phone(root,prompt,submit) {
      showQuestion(root,prompt)
      buttons(root,prompt.entries.map(e=>e.label),i=>submit(prompt.entries[i].seat))
    },
    card(root,answer) { root.textContent='#'+answer }
  })
}
