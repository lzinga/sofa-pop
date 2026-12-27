import type { LobbyGame } from '../core/game'
import type { LobbyView } from '../core/net'
import { onPhone } from '../core/extras'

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
let playing: LobbyGame | undefined
/** What this phone sent last for the question on the screen. */
let draft: (()=>void) | undefined, answer: (()=>void) | undefined
/** The warning for this answer has been given. */
let hurried = false

export function roundError(message:string) {
  clearTimeout(pending)
  pending = undefined
  body.inert = false
  receipt.hidden = true
  receipt.textContent = ''
  get('roundIssue').textContent = message
  if (message && playing) onPhone(playing,'refused')
}

/** A connection can be dead for a while before anybody notices, so say the latest again once it is back. */
export function resend() {
  if (pending !== undefined) answer?.()
  else draft?.()
}

export function clearRound() {
  draft = answer = undefined
  get('phoneTimer').hidden=true
  active = ''
  cleanup?.()
  cleanup = undefined
  roundError('')
  panel.hidden = true
  delete panel.dataset.phase
  delete panel.dataset.step
  delete panel.dataset.sent
  delete panel.dataset.input
  heading.classList.remove('unseen')
  body.replaceChildren()
  score.hidden = true
  result.textContent = heading.textContent = ''
}

// A presence update must never discard a drawing, photo preview or other unsent input.
export function showRound(game:LobbyGame, view:LobbyView, send:(action:string,value:unknown)=>boolean) {
  const step = view.round
  if (!step) return
  const place = step.step ? ':'+step.step.index : ''
  const action = step.phase+':'+step.id+place
  const key = [game.id,view.code,view.mine,action,step.sent,step.wait,step.score?.final].join('/')
  function clock(){
    const timer=get('phoneTimer'), left=step?.seconds
    // The network may turn an absent clock into null.
    timer.hidden=left==null
    if(left==null)return
    timer.classList.toggle('urgent',left<=10)
    if(left>10) hurried=false
    else if(left>0 && !hurried && !step?.paused && 'input' in panel.dataset){
      hurried=true
      onPhone(game,'hurry')
    }
    timer.querySelector('span')!.textContent=(step?.paused?'Paused · ':'')+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')
  }
  if (active === key) {
    clock()
    panel.hidden = false
    return
  }
  // Only an answer this phone just sent. A reload shows the same screen again.
  const answered = pending !== undefined && !!step.sent
  clearRound()
  playing = game
  hurried = false
  active = key
  clock()
  panel.hidden = false
  panel.dataset.game = game.id
  // The TV has the floor, so this phase shows nothing else.
  panel.dataset.phase = step.wait ? 'wait' : step.phase
  if (step.step) panel.dataset.step = step.step.name
  panel.dataset.sent = String(step.sent)
  // While someone answers, the page holds only the question and the input.
  if (!step.wait && !step.sent && step.phase !== 'result') panel.dataset.input = ''
  get('roundGame').textContent = game.title
  if ('input' in panel.dataset) onPhone(game,'question')
  else if (answered) onPhone(game,'sent')
  else if (!step.wait && step.phase === 'result' && step.score) onPhone(game,step.score.final && step.score.place === 1 ? 'win' : 'result')
  window.scrollTo(0,0)

  function submit(value:unknown) {
    if (key !== active || pending !== undefined) return
    answer = () => send(action,value)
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
    const voting = !!step.step && !!game.play?.steps[step.step.name]?.vote
    heading.textContent = step.kept?'Time’s up! We sent what you had.':
      step.auto?(game.play?.timeoutMessage ?? 'Time’s up! Auto entry.'):
      step.abstained?(voting?'Voting closed':'Time’s up!'):voting?'Voted!':'Sent!'
  } else {
    // For focus and screen readers. The question itself is the visible heading.
    heading.textContent = 'Your turn'
    heading.classList.add('unseen')
    const controls=step.step && game.play?.steps[step.step.name]
    if (controls) cleanup = controls.phone(body,step.step!.prompt,submit,value=>{
      if(key!==active) return
      draft=()=>send('draft:'+step.id+place,value)
      draft()
    },
      // The network may turn an absent draft into null.
      step.step!.saved ?? undefined)
    else roundError('Update this controller by reloading the page.')
  }
  heading.focus({preventScroll:true})
}
