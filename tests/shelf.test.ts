import assert from 'node:assert/strict'
import test from 'node:test'
import { perPage, shelfSpots, tile } from '../src/shelfLayout'

test('every page size fits between the title and the details without overlap',()=>{
  for(let count=1;count<=perPage;count++) {
    const spots=shelfSpots(count)
    assert.equal(spots.length,count)
    for(const [i,a] of spots.entries()) {
      assert.ok(a.x-tile.width/2>=40 && a.x+tile.width/2<=1560,count+' tiles fit sideways')
      assert.ok(a.y-tile.height/2>=155 && a.y+tile.height/2<=715,count+' tiles fit in height')
      for(const b of spots.slice(i+1)) assert.ok(Math.abs(a.x-b.x)>=tile.width+20 || Math.abs(a.y-b.y)>=tile.height+20)
    }
  }
})
