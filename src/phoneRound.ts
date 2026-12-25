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
  delete panel.dataset.input
  heading.classList.remove('unseen')
  body.replaceChildren()
  score.hidden = true
  result.textContent = heading.textContent = ''
}

// A presence update must never discard a drawing, photo preview or other unsent input.
export function showRound(game:LobbyGame, view:LobbyView, send:(action:string,value:string|number)=>boolean) {
  const step = view.round
  if (!step) return
  const action = step.phase+':'+step.id
  const key = [game.id,view.code,view.mine,step.id,step.phase,step.sent,step.wait,step.score?.final].join('/')
  if (active === key) {
    panel.hidden = false
    return
  }
  clearRound()
  active = key
  panel.hidden = false
  panel.dataset.game = game.id
  // The TV has the floor, so this phase shows nothing else.
  panel.dataset.phase = step.wait ? 'wait' : step.phase
  panel.dataset.sent = String(step.sent)
  // While someone answers, the page holds only the question and the input.
  if (!step.wait && !step.sent && step.phase !== 'result') panel.dataset.input = ''
  get('roundGame').textContent = game.title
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

  result.hidden = !!step.wait || step.phase !== 'result'
  if (step.wait) heading.textContent = 'Look at the TV!'
  else if (step.phase === 'result') {
    heading.textContent = 'Results'
    result.textContent = step.result ?? 'Look at the TV!'
    if (step.score) {
      const {points,total,place,final} = step.score
      score.hidden = false
      score.textContent = final ? 'Final score: ' : '+'+points+' this round'
      // The TV reveals the last totals first.
      if (total !== undefined && place !== undefined)
        score.textContent += (final ? '' : ' • ')+total+(total === 1 ? ' point' : ' points')+' • '+
          place+(['st','nd','rd'][place-1] ?? 'th')+' place'
    }
  } else if (step.sent) {
    heading.textContent = step.phase === 'write' ? 'Sent!' : 'Voted!'
  } else if (step.phase === 'vote') {
    heading.textContent = step.prompt
    for (const seat of view.seats) {
      if (seat.number === view.mine || step.choices && !step.choices.includes(seat.number)) continue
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
    // For focus and screen readers. The question itself is the visible heading.
    heading.textContent = 'Your turn'
    heading.classList.add('unseen')
    if (game.round) cleanup = game.round.compose(body,step.prompt,submit,step.variant)
    else roundError('Update this controller by reloading the page.')
  }
  heading.focus({preventScroll:true})
}
