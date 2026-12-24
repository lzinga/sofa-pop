import type { LobbyGame } from '../core/game'
import type { LobbyView } from '../core/net'

const get = (id:string) => document.getElementById(id)!
const panel = get('round')
const body = get('roundBody')
const receipt = get('roundReceipt')
const result = get('roundResult')
const score = get('roundScore')
const heading = get('roundHeading')
let active = ''
let cleanup: void | (() => void)
let pending: number | undefined

export function roundError(message:string) {
  clearTimeout(pending)
  pending = undefined
  body.inert = false
  receipt.hidden = true
  receipt.textContent = ''
  get('roundIssue').textContent = message
}

export function clearRound() {
  active = ''
  cleanup?.()
  cleanup = undefined
  roundError('')
  panel.hidden = true
  delete panel.dataset.phase
  delete panel.dataset.sent
  body.replaceChildren()
  score.hidden = true
  result.textContent = heading.textContent = ''
}

// A presence update must never discard a drawing, photo preview or other unsent input.
export function showRound(game:LobbyGame, view:LobbyView, send:(action:string,value:string|number)=>boolean) {
  const step = view.round
  if (!step) return
  const action = step.phase+':'+step.id
  const key = [game.id,view.code,view.mine,step.id,step.phase,step.sent].join('/')
  if (active === key) {
    panel.hidden = false
    return
  }
  clearRound()
  active = key
  panel.hidden = false
  panel.dataset.game = game.id
  panel.dataset.phase = step.phase
  panel.dataset.sent = String(step.sent)
  get('roundGame').textContent = game.title+' • Round '+step.id
  window.scrollTo(0,0)

  function submit(value:string|number) {
    if (key !== active || pending !== undefined) return
    if (!send(action,value)) {
      roundError('Check the connection and try again.')
      return
    }
    get('roundIssue').textContent = ''
    body.inert = true
    receipt.hidden = false
    receipt.textContent = 'Sending…'
    pending = window.setTimeout(() => roundError('No reply yet. Try again.'),8000)
  }

  result.hidden = step.phase !== 'result'
  if (step.phase === 'result') {
    heading.textContent = 'Results'
    result.textContent = step.result ?? 'Look at the TV!'
    if (step.score) {
      const {points,total,place,final} = step.score
      const rank = place+(['st','nd','rd'][place-1] ?? 'th')
      score.hidden = false
      score.textContent = (final ? 'Final score: ' : '+'+points+' this round • ')+total+(total === 1 ? ' point' : ' points')+' • '+rank+' place'
    }
  } else if (step.sent) {
    heading.textContent = step.phase === 'write' ? 'Entry received!' : 'Vote received!'
    receipt.hidden = false
    receipt.textContent = 'Watch the TV for the next step.'
  } else if (step.phase === 'vote') {
    heading.textContent = step.prompt
    for (const seat of view.seats) {
      if (seat.number === view.mine) continue
      const vote = document.createElement('button')
      vote.type = 'button'
      vote.dataset.vote = String(seat.number)
      vote.textContent = '#'+seat.number+' '+seat.name
      const character = document.createElement('small')
      character.textContent = game.cast[seat.i].name
      vote.append(character)
      vote.onclick = () => submit(seat.number)
      body.append(vote)
    }
  } else {
    heading.textContent = 'Your turn'
    if (game.round) cleanup = game.round.compose(body,step.prompt,submit,step.variant)
    else roundError('Update this controller by reloading the page.')
  }
  heading.focus({preventScroll:true})
}
