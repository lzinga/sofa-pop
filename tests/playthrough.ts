import assert from 'node:assert/strict'
import test from 'node:test'
import { Absence } from '../core/Absence'
import { Match } from '../core/Match'
import { Room } from '../core/net'
import { StepRound } from '../core/StepRound'
import { sample } from '../core/sample'
import type { LobbyGame } from '../core/game'

const answer=(r:StepRound,seat:number,prompt:unknown)=>sample(r.current.step,prompt,seat)
function table(game:LobbyGame,size:number) {
  const room=new Room(game,game.cast.map(c=>c.name),game.lobby.host({react(){},refresh(){}}))
  for(let i=0;i<size;i++) assert.equal(room.act('phone'+i,{type:'join',i,name:''}),undefined)
  let now=0, id=0
  const deal=()=>{
    const r=new StepRound(game.play!,room.seats,++id,id,room.seats)
    r.clock=()=>now
    room.round=r
    return r
  }
  return {room,deal,view:(seat:number)=>room.view('phone'+(seat-1)).round!,
    send:(seat:number,value:unknown)=>{
      const v=room.view('phone'+(seat-1)).round!
      return room.action('phone'+(seat-1),'step:'+v.id+':'+v.step!.index,value)
    },
    wait(){now+=1e6}}
}

/** Plays full matches at the smallest and largest size, with silence and with a lost phone. */
export function playthrough(game:LobbyGame) {
  for(const size of [game.minPlayers,game.maxPlayers]) {
    const name=game.id+' with '+size+' players'
    test(name+': a full match where everybody answers',()=>{
      const t=table(game,size), match=new Match(game.play!.rounds?.(size) ?? game.rounds ?? 1)
      assert.ok(match.length>=1)
      while(!match.finished) {
        const r=t.deal()
        assert.ok(r.rules.title && r.rules.brief.length>0 && r.rules.brief.length<4)
        for(let guard=0;r.phase!=='result';guard++) {
          assert.ok(guard<200,'the round ends')
          if(!r.revealing) {
            for(const p of r.players) if(r.held) assert.ok(t.view(p.number).wait)
            r.held=false
            r.startTimer()
            assert.ok(r.seconds)
            for(const {number:seat} of [...r.crowd]) {
              const {step}=t.view(seat), value=answer(r,seat,step!.prompt)
              assert.deepEqual(JSON.parse(JSON.stringify(step)),step,'prompts survive the network')
              assert.equal(t.send(seat,value),undefined)
              assert.ok(t.view(seat).sent)
              // Nobody else hears about it before the step is over.
              if(typeof value==='string' && value.length>3) for(const other of r.players) if(other.number!==seat) {
                const seen=t.view(other.number)
                if(!JSON.stringify(seen.step?.prompt ?? '').includes(value)) assert.ok(!JSON.stringify(seen).includes(value))
              }
            }
          }
          assert.ok(r.advance())
        }
        assert.ok([...r.points().values()].every(Number.isFinite))
        assert.ok(r.result())
        if(r.held) for(const p of r.players) assert.ok(t.view(p.number).wait)
        r.held=false
        // The TV still asks for all of these while it shows the result.
        assert.deepEqual([r.pending.length,r.crowd.length,r.progress.size,r.seconds,r.nudgeAfter,r.opening],[0,0,0,undefined,Infinity,false])
        match.record(r)
      }
      assert.equal(match.standings().length,size)
    })

    test(name+': nobody answers, and the round still ends',()=>{
      const t=table(game,size), r=t.deal()
      for(let guard=0;r.phase!=='result';guard++) {
        assert.ok(guard<200)
        if(!r.revealing) {
          r.held=false
          r.startTimer()
          t.wait()
          if(!r.ready) assert.ok(r.expire() && r.ready)
        }
        assert.ok(r.advance())
      }
      assert.ok([...r.points().values()].every(Number.isFinite))
      assert.ok(r.result())
    })

    test(name+': someone leaves for good',()=>{
      for(const early of [true,false]) {
        const t=table(game,size)
        let r=t.deal(), now=1e6
        const absence=new Absence(()=>now), gone=r.players.at(-1)!
        if(!early) while(r.opening) {
          r.held=false
          for(const {number:seat} of [...r.crowd]) t.send(seat,answer(r,seat,t.view(seat).step!.prompt))
          r.advance()
        }
        t.room.presence('phone'+(size-1),false,now)
        now+=31000
        for(let guard=0;r.phase!=='result';guard++) {
          assert.ok(guard<200)
          if(!r.revealing) {
            r.held=false
            for(const {number:seat,online} of [...r.crowd]) if(online) assert.equal(t.send(seat,answer(r,seat,t.view(seat).step!.prompt)),undefined)
            if(!r.ready) {
              const offer=absence.offer(r)!
              // Too few players left is a fair answer. The TV says so and the host decides.
              if(!offer.enough) { assert.ok(size-1<r.fewest); break }
              assert.deepEqual(offer.people,[gone])
              const next=absence.skip(r,offer.key)!
              if(next!==r) {
                // Only a hidden role may be dealt again, and never with the missing player.
                assert.ok(r.rules.hidden && early && next.held && !next.players.includes(gone))
                t.room.round=r=next
                continue
              }
            }
            assert.ok(r.ready)
          }
          assert.ok(r.advance())
        }
      }
    })
  }
}
