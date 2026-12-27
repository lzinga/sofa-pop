import type { StepRound } from '../StepRound'

/**
 * One thing people do on their phones: type, draw, pick. The TV and the phones both load it,
 * so use plain DOM only. Prompts and answers must survive JSON.
 */
export interface StepSpec<Prompt,Answer> {
  seconds:number
  /** Runs on the TV for everything a phone sends. */
  valid(answer:unknown,prompt:Prompt):answer is Answer
  /** A valid answer for the shared tests. Needed if they cannot guess one from the prompt or timeout. */
  sample?(prompt:Prompt,n:number):Answer
  /** The answer of somebody who ran out of time without a usable draft. Omit it to leave them without one. */
  timeout?(prompt:Prompt):Answer
  /**
   * The phone. Show the question and the input only. Call submit once, and draft whenever there is
   * something worth keeping if the time runs out.
   */
  phone(root:HTMLElement,prompt:Prompt,submit:(answer:Answer)=>void,draft:(answer:Answer)=>void):void | (()=>void)
  /** One player's answer on the TV. */
  card(root:HTMLElement,answer:Answer):void
}
export interface AskOptions<Answer> {
  /** The seats that act. Everybody in the round by default. With nobody left the step is passed over. */
  who?:readonly number[] | ((round:StepRound)=>readonly number[])
  /** The heading on the TV. Defaults to the title of the round. */
  title?:string
  /** What to do, on the TV. Never on a phone. */
  coach?:string
  /** A check that must stay on the TV, because it would give something away. Returns what to tell the player. */
  check?(answer:Answer,seat:number,round:StepRound):string | undefined
  /**
   * Draws the TV while people answer, instead of the list of players. Phones wait a moment first,
   * so everybody looks up. After the brief there is no extra wait.
   */
  show?(root:HTMLElement,round:StepRound):void
  /** Draws the TV once everybody has answered, before the next step. */
  reveal?(root:HTMLElement,round:StepRound):void
}
/** A step in its place in a round. The same step can appear many times. Answers belong to the place. */
export interface Placed<Prompt=any,Answer=any> extends AskOptions<Answer> {
  step:Step<Prompt,Answer>
  prompt(seat:number,round:StepRound):Prompt
}
export interface Step<Prompt=any,Answer=any> extends StepSpec<Prompt,Answer> {
  /** The prompt is one value for everybody, or a function that runs on the TV when the step opens. */
  ask(prompt:Prompt | ((seat:number,round:StepRound)=>Prompt),options?:AskOptions<Answer>):Placed<Prompt,Answer>
}
/** Everything about one deal. Only the TV has it, so it may hold secrets. */
export interface StepRules {
  title:string
  /** For styles. */
  variant?:string
  /** One to three short lines on the TV before the phones wake up. */
  brief:string[]
  /** One or two lines that replace the brief right after the rules. */
  recap?:string[]
  play:Placed[]
  /** The answers to show with the points at the end of the round. */
  gallery?:Placed
  score(seat:number,round:StepRound):number
  /** One line at the end of the round, for the TV and the phones. */
  result(round:StepRound):string
}
export interface StepGame {
  /** Every step the game uses. Phones find the controls by these names. */
  steps:Record<string,Step>
  /** Rounds in a match. Defaults to rounds in game.json, or one. */
  rounds?(players:number):number
  /** The host may go on without missing players while this many are left. Defaults to 2. */
  fewest?:number
  /** turn counts from one and keeps counting through rematches in one room. */
  deal(table:{players:number[]; names:ReadonlyMap<number,string>; turn:number}):StepRules
}

/** Copy a step with {...step, valid} to change one part of it. */
export function defineStep<Prompt,Answer>(spec:StepSpec<Prompt,Answer>):Step<Prompt,Answer> {
  return {...spec,ask(prompt,options) {
    return {...options,step:this,prompt:typeof prompt==='function'?prompt as (seat:number,round:StepRound)=>Prompt:()=>prompt}
  }}
}
export const defineRound=(game:StepGame)=>game

/** What most steps ask. note is private to the seat, for example a secret role. */
export interface Question { question:string; note?:string }
export function showQuestion(root:HTMLElement,{question,note}:Question) {
  if(note){
    const ticket=document.createElement('strong')
    ticket.dataset.note=''
    ticket.textContent=note
    root.append(ticket)
  }
  const title=document.createElement('h2')
  title.textContent=question
  root.append(title)
  return title
}
