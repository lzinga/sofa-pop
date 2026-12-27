import { buttons, type Choice } from './choice'
import { defineStep, showQuestion } from './step'

/**
 * Vote for one of several answers without knowing whose they are. The vote is a position in options,
 * so two equal answers stay apart and no phone learns who wrote what. A missed vote stays missing.
 * letters are off when the options have names of their own.
 */
export function ballotStep({seconds,letters=true}:{seconds:number; letters?:boolean}) {
  return defineStep<Choice,number>({
    seconds,vote:true,
    valid:(vote,{options,mine}):vote is number=>Number.isInteger(vote) && (vote as number) in options && vote!==mine,
    sample:({options,mine},n)=>[n%options.length,(n+1)%options.length].find(i=>i!==mine)!,
    phone(root,prompt,submit) {
      showQuestion(root,prompt)
      buttons(root,prompt.options.map((text,i)=>i===prompt.mine?undefined:text),submit,letters)
    },
    card(root,vote) { root.textContent=String.fromCharCode(65+vote) }
  })
}
