import { controller, playerName, validCode, type ConnectionState, type LobbyView, type Message } from '../core/net'
import { portrait } from './portrait'
import { connection as config } from './connection'
import { games } from './catalog'
import { clearRound, roundError, showRound } from './phoneRound'

const get = (id: string) => document.getElementById(id)!
const name = get('name') as HTMLInputElement
const entry = get('entry') as HTMLInputElement
let link: ReturnType<typeof controller> | undefined
let snapshot: LobbyView | undefined
let editing = false
let timeout: number | undefined
let cooldown = 0
let reactionTimer: number | undefined
let removed = false
const me = () => snapshot?.seats.find(s => s.number === snapshot?.mine)

function label(id:string, text:string) {
  const el = get(id)
  if (el.textContent !== text) el.textContent = text
}

function idle() {
  clearTimeout(timeout)
  timeout = undefined
}
function reset() {
  clearRound()
  idle()
  clearTimeout(reactionTimer)
  get('cast').replaceChildren()
  for (const id of ['displayName','badge','greeting']) get(id).textContent = ''
  snapshot = undefined
  removed = false
  editing = false
  cooldown = 0
  name.value = ''
  get('issue').textContent = get('count').textContent = ''
  get('face').replaceChildren()
  get('reactions').replaceChildren()
  document.querySelector('ol')!.replaceChildren()
}

function rules() {
  const game = games.find(g => g.id === snapshot?.game)
  const panel = get('rules') as HTMLDetailsElement
  panel.hidden = !game
  if (!game || panel.dataset.game === game.id) return
  panel.dataset.game = game.id
  panel.open = false
  panel.querySelector('ul')!.replaceChildren(...[...game.steps,{icon:'⭐',title:'Scoring',text:game.scoring}].map(step => {
    const row = document.createElement('li'), title = document.createElement('b')
    title.textContent = step.icon+' '+step.title+'. '
    row.append(title,step.text)
    return row
  }))
}

function connection(state: ConnectionState | 'manual' | 'failed') {
  get('lobby').hidden = state !== 'ready' || !!snapshot?.round
  if (state !== 'ready') get('round').hidden = get('rules').hidden = true
  else rules()
  get('connect').hidden = state === 'ready'
  if (state === 'ready') return
  if (state === 'closed') {
    reset()
    history.replaceState(null,'',location.pathname)
    get('code').textContent = ''
  }
  const [title,hint] = {
    manual:['Join a game','Enter the six characters on the TV.'],
    connecting:['Joining…','Keep this page open.'],
    reconnecting:['Reconnecting…','Looking for your seat on the TV.'],
    missing:['Can’t find the TV','Check your Wi-Fi or scan the new code.'],
    closed:['Game over!','Scan the next code to play again.'],
    failed:['Connection unavailable','Try a recent browser or join on the TV.']
  }[state]
  label('state',title)
  label('hint',hint)
  get('manual').hidden = state !== 'manual' && state !== 'closed'
  get('again').hidden = state !== 'missing' && state !== 'failed'
}

function start() {
  link?.stop()
  reset()
  const code = location.hash.slice(1).toUpperCase()
  entry.value = ''
  get('code').textContent = ''
  if (!validCode(code)) return connection('manual')
  get('code').textContent = code
  try { link = controller(code,config(),receive,connection) }
  catch { connection('failed') }
}
function submit(type: 'join'|'leave'|'rename', i?: number) {
  if (timeout !== undefined) return
  if (type !== 'leave' && playerName(name.value) === null) {
    get('issue').textContent = 'Use up to 24 characters without network addresses.'
    name.focus()
    return
  }
  get('issue').textContent = ''
  if (!link?.send({type,i,name:name.value})) return link?.retry()
  timeout = window.setTimeout(() => {
    idle()
    get('issue').textContent = 'Check your connection and try again.'
  },8000)
}
function receive(msg: Message) {
  if (msg.type === 'error' || msg.type === 'removed') {
    idle()
    if (msg.type === 'removed') removed = true
    else if (snapshot?.round) roundError(msg.message)
    else get('issue').textContent = msg.message
    return
  }
  if (msg.type !== 'lobby') return
  const hadSeat = !!me()
  const wasEditing = editing
  snapshot = msg
  if (msg.accepted || hadSeat !== !!me()) {
    idle()
    get('issue').textContent = removed ? 'The TV released your seat.' : ''
    removed = false
    if (hadSeat !== !!me()) {
      clearTimeout(reactionTimer)
      cooldown = 0
      window.scrollTo(0,0)
    }
    editing = false
    name.value = ''
    get('count').textContent = ''
  }
  rules()
  render()
  if (msg.round) return
  if (hadSeat !== !!me()) get('greeting').focus({preventScroll:true})
  else if (wasEditing && !editing) get('edit').focus()
}

function greeting() {
  const seat = me()
  if (!seat || editing || snapshot?.round) return
  const head = get('greeting')
  head.style.whiteSpace = 'nowrap'
  label('greeting','You’re in, '+seat.name+'!')
  const overflow = head.scrollWidth > head.clientWidth
  if (overflow) head.textContent = 'You’re in!'
  label('displayName',overflow ? seat.name : '')
  head.style.whiteSpace = ''
}
function render() {
  const view = snapshot
  if (!view) return
  const game = games.find(g => g.id === view.game)
  if (!game) { link?.stop(); return connection('failed') }
  const seat = me()
  const full = view.seats.length >= game.maxPlayers
  document.documentElement.style.setProperty('--accent',game.accent)
  get('lobby').hidden = !!view.round
  if (view.round) {
    idle()
    clearTimeout(reactionTimer)
    editing = false
    name.value = ''
    get('count').textContent = get('issue').textContent = ''
    showRound(game,view,(action,value) => {
      if (link?.send({type:'action',action,value})) return true
      link?.retry()
      return false
    })
    return
  }
  if (get('round').dataset.phase) {
    clearRound()
    window.scrollTo(0,0)
  }
  get('title').textContent = game.title
  if (!seat || editing) label('displayName','')
  const waiting = !seat && (view.locked || full)
  get('waiting').hidden = !waiting
  label('waiting',!waiting ? '' : view.locked ?
    'Keep this page open. The picker will appear when the TV unlocks the room and a seat is free.' :
    'Keep this page open. You can choose a character as soon as a seat opens.')
  get('profile').hidden = get('players').hidden = !seat || editing
  get('options').hidden = seat ? !editing : view.locked || full
  get('changes').hidden = !editing
  const cast = get('cast')
  cast.hidden = !!seat
  if (seat || waiting) cast.replaceChildren()
  if (editing) {
    label('greeting','Edit name')
    return
  }
  if (!seat) {
    label('greeting',view.locked ? 'Room locked' : full ? 'All seats taken' : 'Pick your '+game.role+'!')
    if (view.locked || full) return
    // Keep the same elements through presence and name updates, including during a tap.
    let lostFocus = false
    game.cast.forEach((actor,i) => {
      let choice = cast.children.item(i) as HTMLButtonElement | null
      if (!choice) {
        choice = document.createElement('button')
        choice.textContent = actor.name
        choice.prepend(portrait(game,i))
        choice.onclick = () => submit('join',i)
        cast.append(choice)
      }
      const focused = document.activeElement === choice
      choice.disabled = view.seats.some(s => s.i === i)
      if (focused && choice.disabled) lostFocus = true
    })
    if (lostFocus) cast.querySelector<HTMLButtonElement>('button:enabled')?.focus()
    return
  }
  if (get('displayName').textContent !== seat.name) greeting()
  get('face').replaceChildren(portrait(game,seat.i))
  get('badge').textContent = 'Seat '+seat.number+' • '+game.cast[seat.i].name
  const reactions = get('reactions')
  const actions = game.lobby.buttons(seat.number,view.privateView)
  while (reactions.childElementCount > actions.length) reactions.lastElementChild!.remove()
  actions.forEach((action,i) => {
    const existing = reactions.children.item(i) as HTMLButtonElement | null
    const button = existing ?? document.createElement('button')
    if (!button.parentNode) reactions.append(button)
    if (button.textContent !== action.label) button.textContent = action.label
    button.setAttribute('aria-disabled',String(Date.now() < cooldown))
    button.onclick = () => {
      if (Date.now() < cooldown) return
      get('issue').textContent = ''
      if (!link?.send({type:'action',action:action.action,value:action.value})) return link?.retry()
      cooldown = Date.now()+(action.cooldownMs ?? 0)
      render()
      clearTimeout(reactionTimer)
      reactionTimer = window.setTimeout(render,action.cooldownMs ?? 0)
    }
  })
  document.querySelector('ol')!.replaceChildren(...view.seats.map(p => {
    const row = document.createElement('li')
    row.value = p.number
    const sameName = view.seats.some(other => other.number !== p.number &&
      other.name.toLowerCase() === p.name.toLowerCase())
    row.textContent = p.name+(sameName ? ' · '+game.cast[p.i].name : '')+(p.online ? '' : ' · Away')
    return row
  }))
}

get('manual').onsubmit = e => {
  e.preventDefault()
  const code = entry.value.trim().toUpperCase()
  if (!validCode(code)) { get('hint').textContent = 'Check the six characters on the TV.'; return }
  location.hash = code
}
get('retry').onclick = start
get('change').onclick = () => { location.hash = '' }
get('options').onsubmit = e => { e.preventDefault(); if (editing) submit('rename') }
get('edit').onclick = () => {
  editing = true
  name.value = me()?.name ?? ''
  render()
  name.focus()
  name.select()
}
get('cancel').onclick = () => {
  editing = false
  name.value = ''
  get('count').textContent = get('issue').textContent = ''
  render()
  get('edit').focus()
}
get('leave').onclick = () => submit('leave')
name.oninput = () => {
  get('count').textContent = playerName(name.value) === null ? 'Check name · 24 max' : '24 max'
  get('issue').textContent = ''
}
addEventListener('resize',greeting)
document.fonts.ready.then(greeting)
addEventListener('hashchange',start)
addEventListener('pagehide',() => { link?.stop(); reset() })
addEventListener('pageshow',e => { if (e.persisted) start() })
start()
