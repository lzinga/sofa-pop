/**
 * A deck that this TV remembers, so a second game night brings new cards. Every card comes once before any returns,
 * and the latest quarter comes last when it starts over.
 */
export function unseen<T>(name:string,cards:readonly T[],text:(card:T)=>string=String,random:()=>number=Math.random) {
  const key = 'sofa.seen.'+name, known = new Map(cards.map(card => [print(text(card)),card]))
  // Phones load the same file but never deal, so the storage is left alone until the first card.
  let past:{seen:string[]; late:string[]}|undefined
  return ():T => {
    past ??= read(key)
    // Cards that were edited or removed since then no longer count.
    past.seen = past.seen.filter(id => known.has(id))
    if (past.seen.length === known.size) past = {seen:[],late:past.seen.slice(-Math.ceil(known.size/4))}
    const {seen,late} = past, left = [...known.keys()].filter(id => !seen.includes(id))
    const fresh = left.filter(id => !late.includes(id)), pile = fresh.length ? fresh : left
    const id = pile[Math.floor(random()*pile.length)]
    seen.push(id)
    try { localStorage.setItem(key,JSON.stringify(past)) } catch { /* It still remembers until the page closes. */ }
    return known.get(id)!
  }
}

function read(key:string) {
  const names = (list:unknown) => Array.isArray(list) ? [...new Set(list.filter((id):id is string => typeof id === 'string'))] : []
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? '{}')
    return {seen:names(saved?.seen),late:names(saved?.late)}
  } catch { return {seen:[],late:[]} }
}
/** A short name for a card. Two of a few hundred cards practically never share one. */
function print(text:string) {
  let hash = 0xcbf29ce484222325n
  for (const char of text) hash = BigInt.asUintN(64,(hash^BigInt(char.codePointAt(0)!))*0x100000001b3n)
  return hash.toString(36)
}
