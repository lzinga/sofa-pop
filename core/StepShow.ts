import { element } from './Guide'
import { portrait } from './portrait'
import { StepRound } from './StepRound'
import type { Show, Stage } from './Show'
import type { StepGame } from './steps/step'

const pace={ allIn:2, look:2, reveal:8, result:9 }

/** The TV for games that list their own steps. Each step may draw the stage itself with show and reveal. */
export function stepShow(tv:Stage,game:StepGame):Show<StepRound> {
  let shown='', held=false

  function step(r:StepRound){
    const {title,coach,show}=r.current
    tv.heading(r,'Step '+(r.index+1),title ?? r.rules.title)
    const main=element('main',tv.root)
    if(show){
      main.className='stage'
      show(main,r)
    } else {
      main.style.setProperty('--cols',tv.cols(r.players.length))
      for(const p of r.players){
        const card=element('article',main), head=element('header',card)
        card.dataset.seat=String(p.number)
        head.append(portrait(tv.game,p.i))
        element('b',head,r.name(p.number))
        element('div',card)
      }
    }
    if(coach) element('p',tv.root,coach).id='coach'
    element('p',tv.root).id='progress'
    tv.buttons(r.held?'Start':'Next')
    if(r.held){
      tv.effect('reveal')
      tv.beat(pace.look)
    }
  }
  function open(r:StepRound){
    tv.label='Next'
    tv.fresh()
    tv.beat(0)
    tv.timer(r)
    if(r.opening) tv.say('phones-open',{delay:.3,fresh:8})
  }
  function reveal(r:StepRound){
    tv.heading(r,'The answer',r.current.title ?? r.rules.title)
    const main=element('main',tv.root)
    main.className='stage'
    r.current.reveal!(main,r)
    element('p',tv.root).id='progress'
    tv.effect('page')
    tv.buttons('Next')
    tv.beat(pace.reveal)
  }
  function result(r:StepRound){
    const {gallery}=r.rules, points=r.points(), high=Math.max(...points.values())
    tv.heading(r,'Results',r.result()).id='result'
    const main=element('main',tv.root)
    main.style.setProperty('--cols',tv.cols(r.players.length))
    r.players.forEach((p,i)=>{
      const card=element('article',main), head=element('header',card), earned=points.get(p.number)!
      card.dataset.seat=String(p.number)
      card.style.setProperty('--i',String(i))
      head.append(portrait(tv.game,p.i))
      element('b',head,r.name(p.number))
      if(gallery) r.card(element('div',card),gallery,p.number)
      const row=r.standings?.find(s=>s.seat===p.number)
      element('small',card,'+'+earned+(row?'  •  '+row.total+' total':'')).className='score'
      if(high>0 && earned===high) card.className='winner'
    })
    element('p',tv.root).id='progress'
    tv.effect(high<=0?'page':main.querySelectorAll('.winner').length>1?'tie':'win')
    tv.buttons(r.final?'Final scores':'Next round')
    tv.beat(pace.result)
  }

  return {
    length:players=>game.rounds?.(players) ?? tv.game.rounds ?? 1,
    deal:(players,id,turn,seated)=>new StepRound(game,players,id,turn,seated),
    go(r){
      tv.sound.voice?.stop()
      if(r.held && !r.revealing) r.held=false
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
      if(held && !r.held && !r.revealing && r.phase==='step'){
        held=false
        open(r)
      }
      if(tv.phase==='step') for(const p of r.players){
        const card=tv.root.querySelector<HTMLElement>('main:not(.stage) [data-seat="'+p.number+'"]')
        if(!card) return
        const sent=r.progress.has(p.number)
        card.querySelector(':scope > div')!.textContent=sent?'✓ Sent':!r.crowd.includes(p)?'\u00a0':p.online?'Thinking…':'Reconnecting…'
        card.classList.toggle('sent',sent)
      }
    },
    message(r,ready,late,count){
      if(r.phase==='result' || r.revealing) return '\u00a0'
      if(r.held) return 'Look up here first!'
      if(ready) return r.progress.size<r.crowd.length?'Time’s up!':'Everyone’s in! Eyes up here…'
      return count+' sent'+(late?'   •   Still busy: '+late:'')
    },
    // The first step is quiet time. Later ones build up, like a vote.
    mood:r=>({phase:r.phase==='result'?'result':r.opening?'write':'vote',
      progress:r.progress.size/Math.max(1,r.crowd.length),variant:r.rules.variant}),
    complete(){
      tv.say('all-in',{within:pace.allIn})
      return pace.allIn
    },
    key:r=>[r.index,r.revealing].join(),
    clear(){},
    cleanup(){ shown='' }
  }
}
