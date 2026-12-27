import { element } from './Guide'
import { portrait } from './portrait'
import { StepRound } from './StepRound'
import type { Show, Stage } from './Show'
import type { StepGame } from './steps/step'

const pace={ allIn:2, look:2, reveal:8, result:9, every:1.5, settle:3, suspense:3, verdict:6 }
type Outcome=(open:boolean)=>void

/** The TV for games that list their own steps. Each step may draw the stage itself with show and reveal. */
export function stepShow(tv:Stage,game:StepGame):Show<StepRound> {
  let shown='', held=false, answered='Next', outcome:Outcome=()=>{}

  const later=(clean:void | (()=>void))=>{ if(clean) tv.cleanups.push(clean) }
  const aside=(r:StepRound,late?:string)=>r.current.aside?.(late) ?? (late?'Still busy: '+late:'')
  function person(r:StepRound,main:HTMLElement,seat:number,position:number){
    const card=element('article',main), head=element('header',card)
    card.dataset.seat=String(seat)
    card.style.setProperty('--i',String(position))
    head.append(portrait(tv.game,r.seated.find(p=>p.number===seat)!.i))
    element('b',head,r.name(seat))
    return card
  }
  /** Seconds until every card is on the table. */
  function dealCards(r:StepRound,main:HTMLElement){
    const {from,every=pace.every}=r.current.cards!
    // Late voters may be at the table without a card of their own.
    const seats=r.order.filter(n=>r.answers(from).has(n)), wait=every*(seats.length>5?.66:1)
    main.className='dealt'
    main.style.setProperty('--cols',tv.cols(seats.length))
    seats.forEach((seat,i)=>r.card(element('div',person(r,main,seat,i)),from,seat))
    tv.root.style.setProperty('--deal',wait+'s')
    if(tv.moving()) for(let i=1;i<seats.length;i++){
      const timer=setTimeout(()=>{if(r.held) tv.effect('card')},i*wait*1000)
      tv.cleanups.push(()=>clearTimeout(timer))
    }
    return pace.settle+seats.length*wait
  }
  function step(r:StepRound){
    const {title,label,coach,show,cards}=r.current, next=r.rules.play[r.index+1]
    let look=r.current.pace?.show ?? pace.look
    tv.heading(r,label ?? 'Step '+(r.index+1),title ?? r.rules.title)
    tv.root.dataset.step=r.stepName
    if(coach && !show) element('p',tv.root,coach).id='coach'
    const main=element('main',tv.root)
    if(cards) look=dealCards(r,main)
    else if(show){
      main.className='stage'
      later(show(main,r))
    } else {
      main.style.setProperty('--cols',tv.cols(r.players.length))
      r.players.forEach((p,i)=>element('div',person(r,main,p.number,i)))
    }
    if(coach && show) element('p',tv.root,coach).id='coach'
    element('p',tv.root).id='progress'
    answered=r.voting?'Show results':next?.cards?'Reveal entries':'Next'
    tv.buttons(!r.held?answered:r.voting?'Start voting':'Start')
    if(r.held){
      tv.effect('reveal')
      if(cards) tv.say('reveal',{delay:.2})
      tv.beat(look)
    }
  }
  function open(r:StepRound){
    const {cards,aloud,announce}=r.current
    tv.label=answered
    tv.root.style.setProperty('--deal','0s')
    if(cards?.question){
      const title=tv.root.querySelector('h1')!
      title.textContent=cards.question
      title.className='asked'
    }
    tv.fresh()
    tv.beat(0)
    tv.timer(r)
    if(aloud) tv.sound.voice?.read(tv.game.id,aloud,{delay:.3})
    if(r.voting) tv.say(announce ?? 'votes-open',{delay:.3,fresh:8})
    else if(r.opening && (!aloud || tv.number===1)) tv.say('phones-open',{delay:.3,fresh:8})
  }
  function reveal(r:StepRound){
    tv.heading(r,r.current.step.vote?'Results':'The answer',r.current.title ?? r.rules.title)
    const main=element('main',tv.root)
    main.className='stage'
    later(r.current.reveal!(main,r))
    element('p',tv.root).id='progress'
    tv.effect('page')
    tv.buttons('Next')
    tv.beat(r.current.pace?.reveal ?? pace.reveal)
  }
  function result(r:StepRound){
    const {gallery,hidden,suspense,tally,play}=r.rules, points=r.points(), high=Math.max(...points.values())
    const caught=hidden?.caught(r), next=r.final?'Final scores':'Next round'
    const winner=(seat:number)=>hidden?caught!==undefined && seat===hidden.seat:high>0 && points.get(seat)===high
    const title=tv.heading(r,'Results',r.result())
    title.id='result'
    const main=element('main',tv.root)
    // Cards that were dealt keep their places. Whoever has none comes last.
    const people=r.seated.filter(p=>points.has(p.number)).map(p=>p.number)
    const order=play.some(p=>p.cards)?[...r.order.filter(n=>people.includes(n)),...people.filter(n=>!r.order.includes(n))]:people
    main.style.setProperty('--cols',tv.cols(order.length))
    // A late voter may make one card more than there were players.
    tv.root.classList.toggle('dense',order.length>5)
    order.forEach((seat,i)=>{
      const card=person(r,main,seat,i)
      if(gallery) r.card(element('div',card),gallery,seat)
      if(tally) element('small',card)
      element('small',card).className='score'
    })
    outcome=open=>{
      title.textContent=open?r.result():suspense!
      for(const card of main.querySelectorAll<HTMLElement>('article')){
        const seat=Number(card.dataset.seat), row=r.standings?.find(s=>s.seat===seat)
        // Empty lines keep their space, so nothing jumps when the points appear.
        const lines=open?[...tally?[tally(seat,r)]:[],'+'+points.get(seat)+(row?'  •  '+row.total+' total':'')]:[]
        card.querySelectorAll(':scope > small').forEach((small,i)=>{small.textContent=lines[i] ?? '\u00a0'})
        if(open && winner(seat)) card.className='winner'
      }
    }
    const secret=!!suspense && r.held
    outcome(!secret)
    element('p',tv.root).id='progress'
    tv.buttons(r.held?'Show it!':next)
    if(hidden){
      // The styles and sounds of the game do the unmasking.
      if(caught!==undefined) tv.effect(caught?'caught':'escaped')
      tv.beat(pace.suspense)
    } else if(secret){
      tv.quiet(true)
      tv.cleanups.push(()=>tv.quiet(false))
      tv.say('votes-in',{delay:.1,within:pace.suspense})
      tv.beat(pace.suspense)
    } else {
      fanfare()
      comment(r)
      tv.beat(pace.result)
    }
  }
  function fanfare(){
    const winners=tv.root.querySelectorAll('main .winner').length
    tv.effect(!winners?'page':winners>1?'tie':'win')
  }
  function comment(r:StepRound){
    const ending=r.rules.ending?.(r)
    if(ending) tv.say(ending,{delay:.2,fresh:6})
  }
  /** The phones may have the result too. */
  function verdict(r:StepRound){
    if(!r.rules.hidden){
      outcome(true)
      tv.quiet(false)
      fanfare()
    }
    tv.label=r.final?'Final scores':'Next round'
    tv.beat(pace.verdict)
    comment(r)
  }

  return {
    length:players=>game.rounds?.(players) ?? tv.game.rounds ?? 1,
    deal:(players,id,turn,seated)=>new StepRound(game,players,id,turn,seated),
    go(r){
      tv.sound.voice?.stop()
      if(r.held && !r.revealing){
        // A host in a hurry skips the rest of the unmasking too.
        if(r.phase==='result' && tv.left) tv.root.dataset.skipped=''
        r.held=false
      }
      else if(!r.advance()) return false
      tv.record(r)
      return true
    },
    update(r){
      const now=[r.id,r.index,r.revealing,r.phase].join()
      if(shown!==now){
        shown=now
        held=r.held
        tv.phase=r.phase==='result'?'result':r.revealing?'reveal':'step'
        if(r.phase==='result') result(r)
        else if(r.revealing) reveal(r)
        else {
          step(r)
          if(!held) open(r)
        }
      }
      if(held && !r.held && !r.revealing){
        held=false
        if(r.phase==='result') verdict(r)
        else open(r)
      }
      if(tv.phase==='step') for(const p of r.players){
        const card=tv.root.querySelector<HTMLElement>('main:not(.stage,.dealt) [data-seat="'+p.number+'"]')
        if(!card) return
        const sent=r.progress.has(p.number)
        card.querySelector(':scope > div')!.textContent=sent?'✓ Sent':!r.crowd.includes(p)?'\u00a0':p.online?'Thinking…':'Reconnecting…'
        card.classList.toggle('sent',sent)
      }
    },
    message(r,ready,late,count){
      if(r.phase==='result') return !(r.held && r.rules.suspense) && r.rules.footnote || '\u00a0'
      if(r.revealing) return '\u00a0'
      if(r.held) return r.voting?'Look up here first. Voting opens in a moment!':'Look up here first!'
      const short=r.progress.size<r.crowd.length || r.timedOut.size>0
      if(ready && r.voting) return short?'Time’s up! Counting submitted votes…':'All votes are in! Drumroll, please…'
      if(ready) return short?'Time’s up! Eyes up here…':'Everyone’s in! Eyes up here…'
      const line=aside(r,late)
      return count+(r.voting?' voted':' sent')+(line?'   •   '+line:'')
    },
    // The first step is quiet time. Later ones build up, like a vote.
    // The band keeps a hidden role to itself until the TV has told.
    mood:r=>({phase:r.phase==='result'?r.held?'vote':'result':r.opening?'write':'vote',
      progress:r.progress.size/Math.max(1,r.crowd.length),variant:r.rules.variant,
      caught:r.phase==='result'?r.rules.hidden?.caught(r):undefined}),
    complete(r){
      const done=r.current.pace?.done ?? pace.allIn
      if(!r.voting) tv.say('all-in',{within:done})
      else if(r.progress.size) tv.say('votes-in',{within:done})
      return done
    },
    key:r=>[r.index,r.revealing].join(),
    clear(){},
    cleanup(){ shown='' }
  }
}
