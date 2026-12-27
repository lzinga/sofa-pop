import { buttons } from './choice'
import { defineStep, showQuestion, type Question } from './step'

/** Leave the player's own seat out of entries. detail is a smaller second line. */
export interface Ballot extends Question { entries:{seat:number; label:string; detail?:string}[] }

/** Vote for a player. The answer is their seat. A missed vote stays missing. letters are off when the labels are names. */
export function voteStep({seconds,letters=true}:{seconds:number; letters?:boolean}) {
  return defineStep<Ballot,number>({
    seconds,vote:true,
    valid:(answer,{entries}):answer is number=>entries.some(e=>e.seat===answer),
    phone(root,prompt,submit) {
      showQuestion(root,prompt)
      buttons(root,prompt.entries.map(e=>e.label),i=>submit(prompt.entries[i].seat),letters)
      root.querySelectorAll<HTMLElement>('[data-pick]').forEach((button,i)=>{
        const {seat,detail}=prompt.entries[i]
        button.dataset.vote=String(seat)
        if(!detail) return
        const small=document.createElement('small')
        small.textContent=detail
        button.append(small)
      })
    },
    card(root,answer) { root.textContent='#'+answer }
  })
}
