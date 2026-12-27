export type Action = 'ArrowUp'|'ArrowDown'|'ArrowLeft'|'ArrowRight'|'Enter'|'Escape'|'Tab'|' '
/** Gamepad buttons by their standard number. */
export const padButtons:Record<number,Action> = { 0:'Enter',1:'Escape',12:'ArrowUp',13:'ArrowDown',14:'ArrowLeft',15:'ArrowRight' }
const aliases:Record<string,Action> = {
  Up:'ArrowUp',Down:'ArrowDown',Left:'ArrowLeft',Right:'ArrowRight',
  Select:'Enter',OK:'Enter',GoBack:'Escape',BrowserBack:'Escape',Back:'Escape'
}
const keys = new Set(['Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' ','Escape'])
const tvKeys: Record<number,Action> = { 23:'Enter', 461:'Escape', 10009:'Escape' }

/** What a key on a keyboard or TV remote means in a menu. */
export function keyAction(e:KeyboardEvent):Action|undefined {
  const action = aliases[e.key] ?? tvKeys[e.keyCode] ?? e.key
  return keys.has(action) ? action as Action : undefined
}
/** Which way a stick points. Undefined between the center and a clear push. */
export function stickAction(x:number,y:number):Action|undefined {
  if (Math.max(Math.abs(x),Math.abs(y))<.7) return
  return Math.abs(x)>Math.abs(y) ? x>0?'ArrowRight':'ArrowLeft' : y>0?'ArrowDown':'ArrowUp'
}
