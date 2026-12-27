import manifest from './game.json'
import { validPicture } from './picture'
import { captionText } from './quote'

export const masks = new Map([
  ['😱', 'Horrified'], ['🤩', 'Starstruck'], ['🤨', 'Suspicious'], ['🥸', 'Undercover'],
  ['😴', 'Asleep'], ['🤯', 'Mind blown'], ['🤪', 'Totally silly'], ['😎', 'Too cool'],
  ['🥳', 'Party time'], ['🙄', 'Not impressed'], ['😇', 'Innocent'], ['🤢', 'Queasy'],
])
/** The last round of a match also offers the faces from the earlier ones. */
export const lastEdition = manifest.rounds
/** edition is the round of the match, from one. */
export interface Assignment { question:string; edition:number }
/** face is one of the masks or a JPEG. from is the round of an earlier face that was reworked. */
export interface FrontPage { face:string; quote?:string; from?:number }

export function valid(answer:unknown,{edition}:Assignment):answer is FrontPage {
  if (!answer || typeof answer !== 'object') return false
  const {face,quote,from} = answer as Record<string,unknown>
  if (from !== undefined && !(edition === lastEdition && Number.isInteger(from) && from as number >= 1 && from as number < edition)) return false
  return typeof face === 'string' && (masks.has(face) || validPicture(face)) &&
    (quote === undefined || quote !== '' && captionText(quote) === quote)
}
