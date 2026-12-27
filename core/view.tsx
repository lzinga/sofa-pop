import { render, type ComponentChildren } from 'preact'
import type { StepRound } from './StepRound'
import type { Placed, Question, StepSpec } from './steps/step'

/*
 * Write a step's screens as JSX. Each helper turns JSX into one of the functions a step or a game already has,
 * so a game can mix JSX and plain DOM. Phones load this file too.
 */

function draw(content:ComponentChildren,root:HTMLElement) {
  render(content,root)
  return ()=>render(null,root)
}

/** The TV stage, for show and reveal: view(round => <h2>…</h2>). */
export const view=(stage:(round:StepRound)=>ComponentChildren)=>(root:HTMLElement,round:StepRound)=>draw(stage(round),root)

/** One answer on the TV, for the card of a step. It is drawn once, so do not use hooks in it. */
export const card=<Answer,>(face:(answer:Answer)=>ComponentChildren)=>(root:HTMLElement,answer:Answer)=>{ draw(face(answer),root) }

export interface Screen<Prompt,Answer> {
  prompt:Prompt
  /** Sends the answer. Call it once. */
  submit(answer:Answer):void
  /** Keeps something unfinished in case the time runs out. */
  draft(answer:Answer):void
  /** What was kept before the page reloaded, for a step with resume. */
  saved?:Answer
}
/** The phone, for the phone of a step. Hooks such as useState work in it. */
export function screen<Prompt,Answer>(Face:(io:Screen<Prompt,Answer>)=>ComponentChildren):StepSpec<Prompt,Answer>['phone'] {
  // A component of its own, so its hooks have somewhere to live.
  const Panel=(io:Screen<Prompt,Answer>)=><>{Face(io)}</>
  return (root,prompt,submit,draft,saved)=>draw(<Panel prompt={prompt} submit={submit} draft={draft} saved={saved}/>,root)
}

/** The question, with a private note above it if there is one. */
export const Ask=({question,note}:Question)=><>
  {note && <strong data-note="">{note}</strong>}
  <h2>{question}</h2>
</>

/** Somebody's answer to an earlier step, drawn by that step: a drawing, a text or a card of the game's own. */
export const Answer=({round,to,seat,class:name}:{round:StepRound; to:Placed; seat:number; class?:string})=>
  <div class={name} ref={el=>{if(el && !el.hasChildNodes()) round.card(el,to,seat)}}/>
