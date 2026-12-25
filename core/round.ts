/** A TV card that needs more than a plain clean-up function. */
export interface TvCard {
  stop():void
  /** The volume changed while this card may be playing. */
  volume?():void
  /** Perform the card once. The TV calls this for each card before voting opens, and again as the winner's encore. */
  show?():Promise<void>
}

/** An optional sequence of anonymous votes. Only the TV knows the authors. */
export interface Ballot {
  question:string
  options:{seat:number;text:string}[]
  seconds:number
  announcement?:string
  excludeAuthors?:boolean
  votes:Map<number,number>
  showResult?:boolean
  render(root:HTMLElement,round:import('./RoundState').RoundState,reveal:boolean):void
}

export interface RoundRules {
  ballots?(round:import('./RoundState').RoundState):Ballot[]
  seconds?:number
  title:string
  variant?:string
  /** Private writing instructions for this seat only. */
  role?:(seat:number)=>string
  prompt:(seat:number)=>string
  /** Heading while the cards are dealt, for games that keep the question back until the discussion. */
  tease?:string
  /** Heading on the TV while everybody votes. */
  question:string
  /** Heading on the phone ballot. Defaults to question. */
  ballot?:string
  reveal:string
  /** Questions the announcer reads while they are on the TV: as writing opens, or as voting opens if they were secret until then. */
  aloud?:{ write?:string; vote?:string }
  odd?:number
  oddLabel?:string
  /** Override the default points per vote and winner bonus. Called only when votes exist. */
  score?(seat:number,round:import('./RoundState').RoundState):number
  /** The verdict in a hidden-role game. votes counts the fingers pointed at the odd player. */
  outcome?:(name:string,caught:boolean,votes:number,players:number)=>string

  // Instructions. They are shown on the TV only, never on a phone.
  /** One to three short lines, alone on the TV before the phones get their prompt. */
  brief?:string[]
  /** One or two lines that replace the brief right after the rules. Only say what the rules do not. */
  recap?:string[]
  /** Stays under the title while players write. */
  coach?:string
  /** Stays under the cards while players vote. */
  voteCoach?:string
  /** Replaces the winner for a moment before the result. Hidden-role games stage their own reveal. */
  suspense?:string
  /** A friendly line about the last players after nudgeAfter seconds of writing. Nothing is taken away. */
  nudge?:(names:string)=>string
  nudgeAfter?:number
  /** Seconds between cards as they are dealt before the vote. */
  deal?:number
}

export interface RoundDefinition {
  /** Optional TV renderer. Without it, the game can style the plain countdown in round.css. */
  renderTimer?(root:HTMLElement,time:{seconds:number;duration:number;paused:boolean}):void
  // roundNumber keeps counting through rematches in one room, so 1 means nobody has seen the rules yet.
  create(players:number[], roundNumber:number, names?:ReadonlyMap<number,string>): RoundRules
  cleanup?():void
  timeout?(prompt:string,variant?:string,draft?:string):string
  timeoutMessage?:string
  /** Return only this seat’s unfinished entry on a phone remount. */
  restoreDraft?:boolean
  validDraft?(value:string):boolean
  /** Replaces player identities on both TV and phone until voting ends. */
  anonymousLabel?:string
  showLabel?:string
  maxEncorePlayers?:number
  // Render once per phone, provide submission, optional cleanup on transition.
  // Show the question and the input only. How-to text belongs in brief and coach.
  compose(root:HTMLElement, prompt:string, submit:(entry:string)=>void, variant?:string, draft?:(entry:string)=>void, role?:string, saved?:string): void | (()=>void)
  valid(entry:string, prompt:string, variant?:string):boolean
  /** Cards play sounds of their own, so nobody talks while they perform. */
  loud?:boolean
  /** The host may go on without missing players while this many are left. Defaults to 2. */
  fewest?:number
  /** The first line of the brief when a round is dealt again without a missing player. */
  redeal?:string
  // Call duck(true) while a card plays its own sound to dip the music, then duck(false).
  // Render a TV card for each submitted entry. 1-10 cards per page.
  card(root:HTMLElement, entry:string, volume:()=>number, variant?:string, duck?:(quiet:boolean)=>void, prompt?:string):void | (()=>void) | TvCard
}
