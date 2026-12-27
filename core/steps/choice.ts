import { defineStep, showQuestion, type Question } from './step'

/** Large buttons, one per line. Each keeps the letter it has on the TV, even if some are left out. */
export function buttons(root:HTMLElement,labels:(string|undefined)[],press:(index:number)=>void,letters=true) {
  labels.forEach((text,i)=>{
    if(text===undefined) return
    const button=document.createElement('button')
    button.type='button'
    button.dataset.pick=letter(i)
    button.textContent=(letters?letter(i)+' · ':'')+text
    button.onclick=()=>press(i)
    root.append(button)
  })
}
export const letter=(i:number)=>String.fromCharCode(65+i)

/** mine is the position of an option this player may not pick, usually their own. */
export interface Choice extends Question { options:string[]; mine?:number }

/** Pick one of several texts. The answer is the text itself. */
export function choiceStep({seconds}:{seconds:number}) {
  return defineStep<Choice,string>({
    seconds,
    valid:(answer,{options,mine}):answer is string=>
      typeof answer==='string' && options.includes(answer) && options.indexOf(answer)!==mine,
    phone(root,prompt,submit) {
      showQuestion(root,prompt)
      buttons(root,prompt.options.map((text,i)=>i===prompt.mine?undefined:text),i=>submit(prompt.options[i]))
    },
    card(root,answer) { root.textContent=answer }
  })
}
