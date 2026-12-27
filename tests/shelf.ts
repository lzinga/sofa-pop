import assert from 'node:assert/strict'
import { shelf } from '../src/catalog'
import { perPage, shelfSpots } from '../src/shelfLayout'

/** Where to press for a game on the first page of the shelf, in stage units. */
export function cardAt(title:string):[number,number] {
  const cards=shelf.slice(0,perPage), index=cards.findIndex(g=>g.title===title)
  assert.ok(index>=0,title+' is on the first page of the shelf')
  const {x,y}=shelfSpots(cards.length)[index]
  return [x,y]
}
