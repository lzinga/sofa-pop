import { graphemes } from '../../core/net/room'

/** Ready-made quotes for the dice. */
export const quips = ['I regret nothing.','No comment!','It was the cat.','I was told there’d be cake.','My good side!',
  'Ask my lawyer. He’s six.','I can explain…','Worth it.','This is my serious face.','I woke up like this.',
  'Mom, I’m famous!','Nobody saw that, right?','I blame the dog.','Best. Day. Ever.','Send snacks.','Wait, what?']

export const captionLimit = 40

/** The tidy caption, '' when blank or null when it cannot be printed. Follows the player name rules. */
export function captionText(value:unknown):string|null {
  if (typeof value !== 'string' || value.length > 512) return null
  const clean = value.normalize('NFC').replace(/[\s\u0000-\u001F\u007f-\u009F]+/gu,' ')
    .replace(/[\u202A-\u202E\u2066-\u2069]/gu,'').trim()
  if (graphemes(clean).length > captionLimit || clean.length > 320 ||
    /(?:\d{1,3}\.){3}\d{1,3}|::|(?:[\da-f]{1,4}:){3,}/i.test(clean)) return null
  // Stacked accents could spill over the rest of the page.
  return /\p{M}{4}/u.test(clean) ? null : clean
}
