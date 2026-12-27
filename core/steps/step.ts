import type { ComponentChildren } from 'preact'
import type { StepRound } from '../StepRound'

/** What one card on the TV may use. */
export interface CardTv {
  seat:number
  /** The place of the card among the others, from one. The same all round. */
  position:number
  round:StepRound
  /** The show is still to come, so the card should not give itself away yet. */
  ahead:boolean
  /** From 0 to 1. */
  volume():number
  /** The card makes a sound of its own: the band dips, the announcer waits and the card gets the class playing. */
  playing(on:boolean):void
}
/** A card that performs. Before a vote the TV gives each one the stage in turn, and the winner again as an encore. */
export interface Act {
  /** Perform once in stage, an empty box under the player's portrait and name. Resolve when it is over or stopped. */
  show(stage:HTMLElement):Promise<void>
  /** Beside the name on the stage. */
  intro?:string
  /** It makes a sound of its own, so nobody talks and the TV adds no noise. */
  loud?:boolean
  /** It fills the stage itself, without the portrait and the name. */
  bare?:boolean
  /** The phones open or the screen changes: end at once and hide nothing any more. */
  stop():void
  /** The volume changed. */
  volume?():void
}

/**
 * One thing people do on their phones: type, draw, pick. The TV and the phones both load it,
 * so use plain DOM or the JSX helpers in core/view.tsx. Prompts and answers must survive JSON.
 */
export interface StepSpec<Prompt,Answer> {
  seconds:number
  /** Runs on the TV for everything a phone sends. */
  valid(answer:unknown,prompt:Prompt):answer is Answer
  /** A valid answer for the shared tests. Needed if they cannot guess one from the prompt or timeout. texts are lines to use, the best first. */
  sample?(prompt:Prompt,n:number,texts:string[]):Answer
  /** An answer with gaps that is worth keeping as a draft, such as one of two cards. It cannot be sent. */
  partial?(draft:unknown,prompt:Prompt):draft is Answer
  /**
   * The answer of somebody who ran out of time. draft is what they had, if partial allows it, so fill its gaps.
   * Omit it to leave them without an answer.
   */
  timeout?(prompt:Prompt,draft?:Answer):Answer
  /** Give the phone its draft back after a reload. Leave it out for large answers, because each draft makes a round trip. */
  resume?:boolean
  /**
   * The phone. Show the question and the input only. Call submit once, and draft whenever there is
   * something worth keeping if the time runs out. saved is an earlier draft of a step with resume.
   */
  phone(root:HTMLElement,prompt:Prompt,submit:(answer:Answer)=>void,draft:(answer:Answer)=>void,saved?:Answer):void | (()=>void)
  /** A vote. The TV, the phones and the announcer use the words and sounds of a vote. */
  vote?:boolean
  /**
   * What the TV puts on a player's card the moment their answer is in, in place of "Sent". It animates in by the styles
   * of the game. It never gets the answer, so it cannot give one away.
   */
  sent?(root:HTMLElement):void
  /** One player's answer on the TV. Return an Act if it performs. tv is only there for the cards of the round itself. */
  card(root:HTMLElement,answer:Answer,tv?:CardTv):void | Act
}
export interface AskOptions<Answer> {
  /**
   * The seats that act. Everybody in the round by default. With nobody left the step is passed over.
   * It may name round.seated too: somebody who was not dealt in can take part, but nobody waits for them.
   */
  who?:readonly number[] | ((round:StepRound)=>readonly number[])
  /** The name of the step in the line at the top. Defaults to its number. */
  label?:string
  /** The heading on the TV. Defaults to the title of the round. */
  title?:string
  /** What to do, on the TV. Never on a phone. */
  coach?:string
  /** The line beside the count while people answer. late names the slow ones, once there are any. */
  aside?(late?:string):string
  /** A recorded question the announcer reads as the phones open. */
  aloud?:string
  /** The line the announcer says as a vote opens: a moment in announcer.json. Defaults to votes-open. */
  announce?:string
  /** Seconds the TV takes for show, after the last answer and for reveal. For steps that come many times in a row. */
  pace?:{ show?:number; done?:number; reveal?:number }
  /** Deals the answers to an earlier step on the TV as cards, one after another. The phones wait until they are out. */
  cards?:{
    from:Placed
    /** Seconds between two cards. Defaults to 1.5. */
    every?:number
    /** Replaces title once the phones open, for a question that was still a secret. */
    question?:string
    /** Hides who made what until the result. The cards are called this and a number, such as 'Edition 2'. */
    anonymous?:string
    /** The word before the count while cards perform, such as 'Now playing: 2 of 4'. */
    playing?:string
  }
  /**
   * A reason not to ask after all, looked up once the TV has shown its part. The TV says it and goes on.
   * round.passed(placed) tells the score about it.
   */
  pass?(round:StepRound):string | undefined
  /** A check that must stay on the TV, because it would give something away. Returns what to tell the player. */
  check?(answer:Answer,seat:number,round:StepRound):string | undefined
  /**
   * Draws the TV while people answer, instead of the list of players. Phones wait a moment first,
   * so everybody looks up. After the brief there is no extra wait. It may return a function that cleans up.
   */
  show?(root:HTMLElement,round:StepRound):void | (()=>void)
  /** Draws the TV once everybody has answered, before the next step. */
  reveal?(root:HTMLElement,round:StepRound):void | (()=>void)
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
  /** A single winner performs the gallery card once more with the result. */
  encore?:boolean
  /**
   * One seat with a secret role. The TV stages the unmasking with the styles of the game before the phones
   * hear about it. If this player is gone before their first answer, the round is dealt again.
   */
  hidden?:{
    seat:number
    /** Found out, got away, or undefined if nobody voted. */
    caught(round:StepRound):boolean | undefined
  }
  /** The heading while the TV holds back the points for a moment. Not with hidden, which stages its own. */
  suspense?:string
  score(seat:number,round:StepRound):number
  /** One line at the end of the round, for the TV and the phones. */
  result(round:StepRound):string
  /** Small print under the result, on the TV only. */
  footnote?:string
  /** One line about a seat above its points. */
  tally?(seat:number,round:StepRound):string
  /** What the announcer comments on: a moment in announcer.json, for example 'tie'. */
  ending?(round:StepRound):string | undefined
}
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
export interface StepGame {
  /** Every step the game uses. Phones find the controls by these names. */
  steps:Record<string,Step>
  /** Rounds in a match. Defaults to rounds in game.json, or one. */
  rounds?(players:number):number
  /** The host may go on without missing players while this many are left. Defaults to 2. */
  fewest?:number
  /** What a phone says when a stand-in answer was sent for it. */
  timeoutMessage?:string
  /** Draws the clock on the TV with code, for a timer that styles alone cannot make. Do not start another timer in it. */
  renderTimer?(root:HTMLElement,time:{seconds:number;duration:number;paused:boolean}):void
  /** The first line of the brief when a round is dealt again because somebody left. */
  redeal?:string
  credits?:Credits
  /** Forget what this page kept during a match, such as photos. The TV and the phones run it when the match or the room ends. */
  cleanup?():void
  /** turn counts from one and keeps counting through rematches in one room. */
  deal(table:{players:number[]; names:ReadonlyMap<number,string>; turn:number}):StepRules
}

/** Copy a step with {...step, valid} to change one part of it. */
export function defineStep<Prompt,Answer>(spec:StepSpec<Prompt,Answer>):Step<Prompt,Answer> {
  return {...spec,ask(prompt,options) {
    return {...options,step:this,prompt:typeof prompt==='function'?prompt as (seat:number,round:StepRound)=>Prompt:()=>prompt}
  }}
}
export const defineCredits=<Kept>(credits:Credits<Kept>)=>credits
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
