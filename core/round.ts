export interface RoundDefinition {
  // All game-specific data returned by create stays on TV. Only prompt goes to an individual.
  create(players:number[], roundNumber:number): {
    title:string
    variant?:string
    prompt:(seat:number)=>string
    reveal:string
    odd?:number
    oddLabel?:string
    outcome?:(name:string,caught:boolean)=>string
    question:string
  }
  // Render once per phone, provide submission, optional cleanup on transition
  compose(root:HTMLElement, prompt:string, submit:(entry:string)=>void, variant?:string): void | (()=>void)
  valid(entry:string, prompt:string, variant?:string):boolean
  // Call duck(true) while a card plays its own sound to dip the music, then duck(false).
  // Render a TV card for each submitted entry. 1-10 cards per page.
  card(root:HTMLElement, entry:string, volume:number, variant?:string, duck?:(quiet:boolean)=>void):void | (()=>void)
}
