import { invite, type Invite } from '../core/net/invite'
import { stayAwake } from '../core/stayAwake'
import { controller, playerName, validCode, type ConnectionState, type LobbyView, type Message } from '../core/net'
import { portrait } from '../core/portrait'
import { connection as config } from './connection'
import { games } from './catalog'
import type { LobbyGame } from '../core/game'
import { hideHost, hostReply, showHost } from './hostBar'
import { mountController } from '../core/live'
import { clearRound, resend, roundError, showRound } from './phoneRound'
import { onPhone, switches, useExtras } from '../core/extras'
import { extras } from './extras'

useExtras(extras)

const get = (id: string) => document.getElementById(id)!
const name = get('name') as HTMLInputElement
const entry = get('entry') as HTMLInputElement
const hosted=config().mode==='pages'
const length=hosted?16:6
const ticketKey='sofa-pop:resume:'+location.pathname
let active:Invite|undefined
entry.maxLength=hosted?19:6
function clearTicket(){
  active=undefined
  try {sessionStorage.removeItem(ticketKey)}catch{}
}
/** Enough to find the room again after a reload. Every game of the night renews it. */
function keepTicket(){
  try {sessionStorage.setItem(ticketKey,JSON.stringify({ticket:active,expires:Date.now()+7200000}))}catch{}
}
function readTicket(){
  try{
    const saved=JSON.parse(sessionStorage.getItem(ticketKey)||'null')
    if(saved?.expires>Date.now())return saved.ticket as Invite
  }catch{}
  clearTicket()
}
let link: ReturnType<typeof controller> | undefined
let snapshot: LobbyView | undefined
let editing = false
let timeout: number | undefined
let wanted: number | undefined // the character this phone just asked for
let cooldown = 0
let reactionTimer: number | undefined
let removed = false
let shown = ''
let returned = false // The TV has just been found, for the first time or again.
const me = () => snapshot?.seats.find(s => s.number === snapshot?.mine)

function label(id:string, text:string) {
  const el = get(id)
  if (el.textContent !== text) el.textContent = text
}

function idle() {
  clearTimeout(timeout)
  timeout = wanted = undefined
}
let controllerId:string|undefined
let stopController:(()=>void)|undefined
function clearController(){
  stopController?.()
  stopController=controllerId=undefined
  get('live').hidden=true
}
function reset() {
  stayAwake(false)
  clearController()
  games.find(g=>g.id===snapshot?.game)?.play?.cleanup?.()
  clearRound()
  hideHost()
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

/** Still looking for the TV, without much hope. */
const stuck = (state: string) => ['missing','blocked','offline'].includes(state)
function connection(state: ConnectionState | 'manual' | 'failed') {
  if(state!=='ready') stayAwake(false)
  if (state === 'ready' && shown !== 'ready') returned = true
  shown = state
  get('lobby').hidden = state !== 'ready' || !!snapshot?.round || !!snapshot?.live
  if (state !== 'ready') {
    clearController()
    get('round').hidden = true
    hideHost()
  }
  get('connect').hidden = state === 'ready'
  if (state === 'ready') return
  if (state === 'closed') {
    if(hosted)clearTicket()
    reset()
    history.replaceState(null,'',location.pathname)
    get('code').textContent = ''
  }
  const [title,hint] = {
    manual:['Join a game',hosted?'Scan the TV QR or enter the four groups of characters.':'Enter the six characters on the TV.'],
    connecting:['Joining…',''],
    reconnecting:['Reconnecting…','Looking for your seat on the TV.'],
    missing:['Can’t find the TV',hosted?'The game may be over. Scan the code on the TV.':'Check your Wi-Fi or scan the new code.'],
    blocked:['Can’t connect to the TV','This network is in the way. Use the same Wi-Fi as the TV, without a VPN.'],
    offline:['No connection','Check the internet on this phone.'],
    moved:['Open in another tab',''],
    closed:['Game over!','Scan the next code to play again.'],
    failed:['Connection unavailable','Try a recent browser or join on the TV.']
  }[state]
  label('state',title)
  label('hint',hint)
  get('manual').hidden = state !== 'manual' && state !== 'closed'
  get('again').hidden = !stuck(state) && state !== 'failed' && state !== 'moved'
}

// The last name typed on this phone, for the next room. Practice phones share one browser.
const nameKey = 'sofapop-name'
function lastName() {
  try { return config().connectLocal ? '' : playerName(localStorage.getItem(nameKey)) ?? '' } catch { return '' }
}
function keepName() {
  try { if (!config().connectLocal) localStorage.setItem(nameKey,playerName(name.value) ?? '') } catch {}
}
/**
 * A swipe from the edge of the screen means Back on many phones. While somebody answers, one extra
 * history entry catches it, so a drawing or a photo is not lost.
 */
const answering = () => 'input' in get('round').dataset
function guard() {
  if (answering() && history.state !== 'answering' && matchMedia('(pointer: coarse)').matches)
    history.pushState('answering','')
}
/** Look for the TV again and keep whatever has not been sent yet. */
function again() {
  if (!stuck(shown) || !link) return start()
  link.retry()
  connection('reconnecting')
}
function start() {
  link?.stop()
  reset()
  const code = location.hash.slice(1).toUpperCase()
  if(hosted && location.hash)history.replaceState(null,'',location.pathname)
  entry.value = ''
  get('code').textContent = ''
  if(hosted){
    if(code){
      clearTicket()
      if(validCode(code,length))active=invite(code)
    }
    if(!active)return connection('manual')
    try{
      keepTicket()
      link=controller(active,config(),receive,connection)
    }catch{clearTicket();connection('failed')}
    return
  }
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
  if (!link?.send({type,i,name:name.value})) return
  if (type === 'join') wanted = i
  if (type !== 'leave') keepName()
  timeout = window.setTimeout(() => {
    idle()
    get('issue').textContent = 'Check your connection and try again.'
  },8000)
}
function receive(msg: Message) {
  if (msg.type === 'host') return hostReply()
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
  // The TV may have moved on to the next game while this phone was asleep.
  if (snapshot && snapshot.game !== msg.game) {
    games.find(g => g.id === snapshot?.game)?.play?.cleanup?.()
    get('cast').replaceChildren()
    idle()
    if (hosted) keepTicket()
  }
  snapshot = msg
  // Somebody else was faster. Accept the next tap now instead of waiting for the refusal.
  if (wanted !== undefined && !me() && msg.seats.some(s => s.i === wanted)) idle()
  if (msg.accepted || hadSeat !== !!me()) {
    const game = games.find(g => g.id === msg.game)
    if (wanted !== undefined && !hadSeat && me() && game) onPhone(game,'join')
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
  render()
  if (msg.round || msg.live) return
  if (hadSeat !== !!me()) get('greeting').focus({preventScroll:true})
  else if (wasEditing && !editing) get('edit').focus()
}

function greeting() {
  const seat = me()
  if (!seat || editing || snapshot?.round || snapshot?.live) return
  const head = get('greeting')
  head.style.whiteSpace = 'nowrap'
  label('greeting','You’re in, '+seat.name+'!')
  const overflow = head.scrollWidth > head.clientWidth
  if (overflow) head.textContent = 'You’re in!'
  label('displayName',overflow ? seat.name : '')
  head.style.whiteSpace = ''
}
function render() {
  stayAwake(shown==='ready' && !!me() && !!(snapshot?.round || snapshot?.live))
  draw()
  // The host's buttons stay away while there is something to answer or type.
  const busy = editing || (answering() && !snapshot?.host?.extend && !snapshot?.host?.early)
  guard()
  showHost(busy ? undefined : snapshot?.host,(press,id) => !!link?.send({type:'host',press,id}))
}
/** One button for each extra this phone can turn on or off. */
function drawSwitches(game: LobbyGame) {
  const list = get('switches'), found = switches(game)
  while (list.childElementCount > found.length) list.lastElementChild!.remove()
  found.forEach((s,i) => {
    const button = (list.children.item(i) ?? list.appendChild(document.createElement('button'))) as HTMLButtonElement
    button.className = 'plain'
    button.type = 'button'
    button.dataset.extra = s.id
    button.setAttribute('aria-pressed',String(s.on))
    if (button.textContent !== s.label+(s.on ? ' on' : ' off')) button.textContent = s.label+(s.on ? ' on' : ' off')
    button.onclick = () => { s.toggle(); drawSwitches(game) }
  })
}
function draw() {
  const view = snapshot
  if (!view) return
  const game = games.find(g => g.id === view.game)
  if (!game) { link?.stop(); return connection('failed') }
  const seat = me()
  const full = view.seats.length >= game.maxPlayers
  document.documentElement.style.setProperty('--accent',game.accent)
  get('lobby').hidden = !!view.round || !!view.live
  if(controllerId!==view.live)clearController()
  if(view.live && seat && game.live){
    if(!stopController){
      editing=false
      idle()
      clearTimeout(reactionTimer)
      controllerId=view.live
      const root=get('live')
      root.dataset.game=game.id
      root.hidden=false
      stopController=mountController(game.live,root,seat.number,values=>link?.send({type:'input',id:view.live,values}))
    }
    return
  }
  if(!seat || !view.round || view.round.score?.final)game.play?.cleanup?.()
  if (view.round) {
    idle()
    clearTimeout(reactionTimer)
    editing = false
    name.value = ''
    get('count').textContent = get('issue').textContent = ''
    showRound(game,view,(action,value) => !!link?.send({type:'action',action,value}))
    if (returned) resend()
    returned = false
    return
  }
  if (get('round').dataset.phase) {
    clearRound()
    window.scrollTo(0,0)
  }
  get('title').hidden = view.resting
  get('title').textContent = game.title
  if (!seat || editing) label('displayName','')
  const waiting = !seat && (view.resting || view.locked || full)
  get('waiting').hidden = !waiting
  label('waiting',!waiting ? '' : view.resting ? 'The next game is coming up…' : view.playing ? 'Waiting for this game to finish…' :
    view.locked ? 'Waiting for the TV…' : 'Waiting for a free seat…')
  get('profile').hidden = get('players').hidden = !seat || editing
  get('options').hidden = seat ? !editing : waiting
  get('changes').hidden = !editing
  const cast = get('cast')
  cast.hidden = !!seat
  if (seat || waiting) cast.replaceChildren()
  if (editing) {
    label('greeting','Edit name')
    return
  }
  if (!seat) {
    label('greeting',view.resting ? 'Look at the TV!' : view.playing ? 'Game in progress' : view.locked ? 'Room locked' : full ? 'All seats taken' : 'Pick your '+game.role+'!')
    if (waiting) return
    // Keep the same elements through presence and name updates, including during a tap.
    let lostFocus = false
    if (!cast.childElementCount && !name.value) name.value = lastName()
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
  drawSwitches(game)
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
      if (!link?.send({type:'action',action:action.action,value:action.value})) return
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
  const code = entry.value.replace(/[\s-]/g,'').toUpperCase()
  if (!validCode(code,length)) { get('hint').textContent = hosted?'Check the four groups on the TV.':'Check the six characters on the TV.'; return }
  // Back leaves the page instead of the room.
  if(hosted){clearTicket();active=invite(code)}
  else history.replaceState(null,'','#'+code)
  start()
}
get('retry').onclick = again
get('change').onclick = () => { if(hosted){clearTicket();start()}else location.hash = '' }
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
addEventListener('popstate',guard)
addEventListener('pagehide',() => { link?.stop(); reset() })
addEventListener('pageshow',e => { if (e.persisted) start() })
if(hosted && !location.hash && performance.getEntriesByType('navigation').some(e=>(e as PerformanceNavigationTiming).type==='reload'))active=readTicket()
start()
