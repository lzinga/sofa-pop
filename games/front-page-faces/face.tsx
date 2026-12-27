import { render } from 'preact'
import { defineStep, type CardTv } from '../../core/steps/step'
import { lastEdition, masks, valid, type Assignment, type FrontPage } from './entry'
import { papers, printLine } from './papers'
import { validPicture } from './picture'
import { captionText } from './quote'
import { studio } from './studio'
import { side } from './warp'

// The TV's own copy of this match's pictures, by seat and round. A player can only ever call up their own.
const printed = new Map<string,string>()
export const clearPrints = () => printed.clear()

/** The finished picture, or the emoji of somebody without one. */
export const Photo = ({face}:{face:string}) => masks.has(face) ? <div class="photo face" role="img" aria-label={masks.get(face)}>{face}</div> :
  <div class="photo"><img width={side} height={side} alt="Front page photo" src={face}/></div>

/** One rival newspaper. The finished face is its front page photo. big adds what only the full page shows. */
function Paper({answer:{face,quote},tv,byline,before}:{answer:FrontPage; tv?:CardTv; byline?:string; before?:{src:string; from:number}}) {
  const place = tv?.position ?? 1
  return <figure class="frontPage">
    <div class="masthead">{papers[(place-1)%papers.length]}</div>
    {tv && byline && <>
      <div class="smallPrint">{printLine(place,tv.round.turn)}</div>
      <div class="headline">{tv.round.rules.title}</div>
    </>}
    <Photo face={face}/>
    <figcaption class={quote && quote.length > 22 ? 'caption long' : 'caption'}>{quote && '“'+quote+'”'}</figcaption>
    {byline && <div class="byline">{byline}</div>}
    {before && <div class="before">
      <img width={side} height={side} alt={'The same face in round '+before.from} src={before.src}/><span>BEFORE</span>
    </div>}
  </figure>
}

export const faceStep = (seconds:number) => defineStep<Assignment,FrontPage>({
  seconds,valid,
  // Never submit a player's unfinished draft or pick a previous photo for them.
  timeout:() => ({face:[...masks.keys()][Math.floor(Math.random()*masks.size)]}),
  sample:(_,n,texts) => ({face:[...masks.keys()][n%masks.size],quote:texts.find(text => captionText(text) === text)}),
  phone:studio,

  card(root,answer,tv) {
    render(<Paper answer={answer} tv={tv}/>,root)
    if (!tv) return
    const {round,seat,position,ahead} = tv, edition = (round.turn-1)%lastEdition+1
    const src = answer.from && printed.get(seat+'/'+answer.from)
    if (validPicture(answer.face)) printed.set(seat+'/'+edition,answer.face)
    // Before the vote every paper lies rolled up on the doorstep, then opens in the middle of the TV.
    // The winner opens once more after the result.
    root.classList.toggle('rolled',ahead)
    let timer = 0, close:(() => void)|undefined
    function stop() {
      clearTimeout(timer)
      close?.()
      close = undefined
      root.classList.remove('rolled')
    }
    return {
      bare:true,stop,
      show:stage => new Promise(done => {
        close = () => { render(null,stage); done() }
        render(<div class={ahead ? 'doorstep' : 'doorstep extra'}>
          <Paper answer={answer} tv={tv} byline={ahead ? 'Edition '+position : round.name(seat)}
            before={src ? {src,from:answer.from!} : undefined}/>
        </div>,stage)
        timer = window.setTimeout(stop,round.players.length > 5 && ahead ? 2100 : 3200)
      })
    }
  }
})
