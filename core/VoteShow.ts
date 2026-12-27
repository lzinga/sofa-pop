import { element } from './Guide'
import { portrait } from './portrait'
import { RoundState } from './RoundState'
import type { RoundDefinition, TvCard } from './round'
import type { Show, Stage } from './Show'

const pace={ allIn:2, voted:2, deal:1.5, settle:3, suspense:3, result:6 }

/** Write, reveal, vote and result, for games with a RoundDefinition. */
export function voteShow(tv:Stage,rules:RoundDefinition):Show<RoundState> {
  let cards:(TvCard & {seat:number})[]=[], held=false, tour=0, turn=0

  function table(r:RoundState){
    const grid=element('main',tv.root)
    grid.style.setProperty('--cols',tv.cols(r.players.length))
    const ordered=r.phase==='write'?r.players:r.order.flatMap(n=>r.players.filter(p=>p.number===n))
    ordered.forEach((p,order)=>{
      const card=element('article',grid)
      card.style.setProperty('--i',String(order))
      card.dataset.seat=String(p.number)
      card.dataset.position=String(order+1)
      const actor=element('header',card)
      if(r.game.anonymousLabel && r.phase==='vote')element('b',actor,r.game.anonymousLabel+' '+(order+1))
      else {
        actor.append(portrait(tv.game,p.i))
        element('b',actor,r.name(p.number))
      }
      const content=element('div',card)
      if(r.phase==='write') return
      const made=r.game.card(content,r.entries.get(p.number)!,()=>tv.sound.audio(true),r.rules.variant,tv.listen,r.rules.prompt(p.number))
      if(made) cards.push({seat:p.number,...typeof made==='function'?{stop:made}:made})
    })
    element('p',tv.root).id='progress'
  }
  function write(r:RoundState){
    tv.heading(r,'Create',r.rules.title)
    element('p',tv.root,r.rules.coach ?? 'Answer on your phone. Keep it secret!').id='coach'
    table(r)
    tv.fresh()
    tv.buttons('Reveal entries')
    tv.timer(r)
    tv.beat(0)
    const {aloud}=r.rules
    if(aloud?.write) tv.sound.voice?.read(tv.game.id,aloud.write,{delay:.3})
    if(!aloud?.write || tv.number===1) tv.say('phones-open',{delay:.3,fresh:8})
  }
  function showBallot(r:RoundState,reveal:boolean){
    const ballot=r.ballot!
    tv.heading(r,reveal?'Results':'Vote '+(r.ballotIndex+1)+' of '+r.ballots.length,ballot.question)
    const grid=element('main',tv.root)
    grid.dataset.index=String(r.ballotIndex)
    ballot.render(grid,r,reveal)
    element('p',tv.root).id='progress'
    tv.effect(reveal?'page':'reveal')
    tv.buttons(reveal?'Continue':'Start voting')
    tv.beat(reveal?3:1)
  }
  function reveal(r:RoundState){
    if(r.ballot)return showBallot(r,false)
    const players=r.players.length, wait=(r.rules.deal ?? pace.deal)*(players>5?.66:1)
    tv.heading(r,'Vote',r.rules.tease ?? r.rules.question)
    if(!r.rules.odd) element('div',tv.root,r.rules.title)
    table(r)
    tv.effect('reveal')
    tv.buttons('Start voting')
    const shows=cards.filter(card=>card.show)
    tv.say('reveal',{delay:.2,within:r.game.loud?1.75:undefined})
    tv.root.style.setProperty('--deal',shows.length?'.2s':wait+'s')
    if(!shows.length){
      if(tv.moving()) for(let i=1;i<players;i++){
        const timer=setTimeout(()=>{if(r.held) tv.effect('card')},i*wait*1000)
        tv.cleanups.push(()=>clearTimeout(timer))
      }
      return tv.beat(pace.settle+players*wait)
    }
    tv.root.querySelectorAll<HTMLButtonElement>('main button').forEach(b=>{b.disabled=true})
    tv.beat(0)
    void perform(r,shows,1.8,()=>tv.beat(1))
  }
  /** Every card plays by itself, one after another. Pausing waits between cards. */
  async function perform(r:RoundState,shows:TvCard[],pause:number,done:()=>void){
    const mine=tour, rest=async(ms:number)=>{
      do await new Promise(done=>setTimeout(done,ms)); while(mine===tour && tv.paused)
      return mine===tour
    }
    if(!await rest(pause*1000)) return
    for(const card of shows){
      turn++
      tv.refresh()
      if(!r.game.loud) tv.effect(tv.phase==='result'?'encore':'page')
      await card.show!().catch(()=>{})
      if(mine!==tour || (tv.phase!=='result' && !await rest(800))) return
    }
    done()
  }
  function vote(r:RoundState){
    tour++
    cards.forEach(card=>card.stop())
    if(r.rules.aloud?.vote) tv.sound.voice?.read(tv.game.id,r.rules.aloud.vote,{delay:.3})
    tv.say(r.ballot?.announcement ?? 'votes-open',{delay:.3,fresh:8})
    tv.fresh()
    tv.root.style.setProperty('--deal','0s')
    tv.root.querySelectorAll<HTMLButtonElement>('main button').forEach(b=>{b.disabled=false})
    if(r.rules.tease){
      const title=tv.root.querySelector('h1')!
      title.textContent=r.rules.question
      title.className='asked'
    }
    tv.label='Show results'
    tv.timer(r)
  }
  function result(r:RoundState){
    const title=tv.heading(r,'Results',!r.hasVotes?'Voting closed':r.rules.odd?'':r.rules.suspense ?? 'And the winner is…')
    title.dataset.title=''
    table(r)
    for(const card of tv.root.querySelectorAll('article')){
      // Empty lines keep their space, so nothing jumps when the votes appear.
      element('small',card,'\u00a0')
      element('small',card,'\u00a0').className='score'
    }
    tv.buttons('Show it!')
    if(r.rules.odd){
      // The game stages this reveal itself, with its own styles and sound.
      outcome(r)
      if(r.hasVotes)tv.effect(r.caught?'caught':'escaped')
    } else {
      tv.quiet(true)
      tv.cleanups.push(()=>tv.quiet(false))
      if(r.hasVotes)tv.say('votes-in',{delay:.1,within:pace.suspense})
    }
    tv.beat(pace.suspense)
  }
  function outcome(r:RoundState){
    const title=tv.root.querySelector<HTMLElement>('[data-title]')!
    title.textContent=r.result()
    title.id='result'
    const points=r.points()
    const rank=(seat:number)=>r.ballots.length?points.get(seat)!:r.count(seat)
    const high=Math.max(...r.players.map(p=>rank(p.number)))
    for(const {number:seat} of r.players){
      const card=tv.root.querySelector('[data-seat="'+seat+'"]')!
      const [tally,score]=card.querySelectorAll(':scope > small')
      const votes=r.count(seat), odd=seat===r.rules.odd
      tally.textContent=(r.timedOut.has(seat)?'Auto • ':'')+(odd?(r.rules.oddLabel ?? 'Odd player')+' • ':'')+votes+(votes===1?' vote':' votes')
      const row=r.standings?.find(s=>s.seat===seat)
      if(row) score.textContent='+'+points.get(seat)+'  •  '+row.total+' total'
      if(high && (r.rules.odd?odd:rank(seat)===high))card.className='winner'
    }
  }
  function verdict(r:RoundState){
    if(!r.rules.odd){
      outcome(r)
      tv.quiet(false)
      if(r.hasVotes)tv.effect(tv.root.querySelectorAll('.winner').length>1?'tie':'win')
    }
    tv.label=r.final?'Final scores':'Next round'
    tv.beat(pace.result)
    const cheer=()=>{if(r.ending) tv.say(r.ending,{delay:.2,fresh:6})}
    // A single winner takes a bow if there is time for the full performance.
    const high=Math.max(...r.players.map(p=>r.count(p.number)))
    const bows=!high || r.rules.odd || r.players.length>(r.game.maxEncorePlayers ?? Infinity)?[]:cards.filter(card=>card.show && r.count(card.seat)===high)
    if(bows.length!==1){cheer();return}
    // The encore shares the six-second result window.
    if(!r.game.loud) cheer()
    void perform(r,bows,.45,()=>{bows.forEach(card=>card.stop())})
  }

  return {
    length:()=>tv.game.rounds ?? 1,
    deal:(players,id,turn,seated)=>new RoundState(rules,players,id,turn,seated),
    go(r){
      if(!r.held && r.ready && r.ballot?.showResult){
        r.held=true
        tv.phase='tally'
        held=true
        showBallot(r,true)
        return true
      }
      if(r.held && r.phase==='vote' && r.duel){
        r.draw()
        r.advance()
        r.held=true
        tv.record(r)
        return true
      }
      if(r.held && tv.phase!=='tally'){
        tv.sound.voice?.stop()
        // A host in a hurry skips the rest of a staged reveal too.
        if(tv.left && tv.phase==='result') tv.root.dataset.skipped=''
        r.held=false
        return true
      }
      if(!r.advance()) return false
      tv.phase=''
      r.held=true
      tv.record(r)
      return true
    },
    update(r){
      if(tv.phase!==r.phase && tv.phase!=='tally'){
        tv.phase=r.phase
        held=r.held
        ;({write,vote:reveal,result})[r.phase](r)
      }
      if(held && !r.held){
        held=false
        if(tv.phase==='vote') vote(r)
        else if(tv.phase==='result') verdict(r)
      }
      if(r.held && tv.phase==='vote') tv.label=r.duel?'Show results':'Start voting'
      if(tv.phase==='write')for(const p of r.players){
        const card=tv.root.querySelector<HTMLElement>('[data-seat="'+p.number+'"]')!
        card.querySelector(':scope > div')!.textContent=r.entries.has(p.number)?'✓ Sent':p.online?'Thinking…':'Reconnecting…'
        card.classList.toggle('sent',r.entries.has(p.number))
      }
    },
    message(r,ready,late,count=''){
      if(tv.phase==='tally') return 'Every vote counts toward the round score.'
      if(tv.phase==='result') return r.held && !r.rules.odd?'\u00a0':
        r.rules.odd && !r.rules.outcome?'The odd player escapes a tie.':r.rules.reveal
      if(r.held && r.duel && !turn) return 'Only two in this one, so both share the win!'
      if(r.held) return turn?(r.game.showLabel ?? 'Entry')+' '+turn+' of '+r.players.length:'Look up here first. Voting opens in a moment!'
      if(ready && tv.phase==='vote' && r.abstained.size)return 'Time’s up! Counting submitted votes…'
      if(ready && tv.phase==='write' && r.timedOut.size)return 'Time’s up! Here come the entries…'
      if(ready) return tv.phase==='write'?'Everyone’s in! Eyes up here…':'All votes are in! Drumroll, please…'
      count+=(tv.phase==='write'?' sent':' voted')+'   •   '
      if(tv.phase==='vote') return count+(late?'Still choosing: '+late+'. Take your time!':
        r.rules.voteCoach ?? 'Talk it over, then vote on your phone!')
      return late && r.rules.nudge?r.rules.nudge(late):count+'No peeking at other phones!'
    },
    // The band keeps the secret until the TV names the winner.
    mood:r=>({phase:r.held && r.phase==='result'?'vote':r.phase,
      progress:r.progress.size/Math.max(1,r.crowd.length),variant:r.rules.variant,caught:r.caught}),
    complete(r){
      if(tv.phase==='write') tv.say('all-in',{within:pace.allIn})
      // The other games open the envelope on the next screen.
      else if(r.rules.odd && r.hasVotes) tv.say('votes-in',{within:pace.voted})
      return r.ballot?1:tv.phase==='write'?pace.allIn:pace.voted
    },
    key:r=>r.ballotIndex,
    clear(){
      turn=0
      tour++
      cards.splice(0).forEach(card=>card.stop())
    },
    excused(r){
      if(tv.phase!=='write') return
      for(const card of tv.root.querySelectorAll<HTMLElement>('main article'))
        if(!r.players.some(p=>String(p.number)===card.dataset.seat)) card.remove()
    },
    performing:r=>!!r.game.loud && r.held && tv.phase==='vote',
    volume:()=>cards.forEach(card=>card.volume?.()),
    cleanup(r){
      rules.cleanup?.()
      r?.entries.clear()
    }
  }
}
