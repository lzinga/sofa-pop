import { launch } from './launch'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { buildSync } from 'esbuild'
import { makeHost } from '../tools/serve'

/**
 * Every round screen at 1280x720 with 3, 5 and 10 players. It runs the real rounds, cards and
 * styles in one page with no phones, so it finds clipped or overlapping cards in seconds.
 */
const harness = `
import { roundScreen } from './core/RoundScreen'
import { showGuide } from './core/Guide'
import { preferences } from './core/PartyScene'
import { games } from './src/catalog'
import { sample } from './core/sample'

preferences.motion = false
// One name of the full 24 characters may end in an ellipsis. The others must fit.
const names = ['Grandma','Uncle Bob','Maximilian','Sam','Great-Aunt Wilhelmina W.','Alexandra','Dad','Mum','Zoë','Christopher']
const long = 'Wobbly wombats want waffles while waltzing with wise walruses in wellies'
const scene = { events:{ once(){} }, input:{ enabled:true } }
const tick = () => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)))

// Fill in a controller the way a chatty player would, and catch what it sends.
function answer(game, prompt, variant, seat) {
  if (variant === 'drawing') return JSON.stringify([[seat%5,20,20,220,140,220,20,20,140],[1,120,80]])
  const root = document.createElement('div')
  root.style.cssText = 'position:fixed;left:-900px;width:360px'
  document.body.append(root)
  let entry
  const cleanup = game.round.compose(root, prompt, value => { entry = value }, variant)
  const send = root.querySelector('[data-print],[data-submit],form button')
  root.querySelector('[data-mix]')?.click()
  root.querySelectorAll('[data-snack]').forEach((b,i) => { if (i === seat%4 || i === 4+seat%4) b.click() })
  root.querySelectorAll('[data-mask]').forEach((b,i) => { if (i === seat%6) b.click() })
  root.querySelectorAll('input[type=range]').forEach(range => { range.value = seat })
  for (const field of root.querySelectorAll('input:not([type]),input[type=text],textarea')) {
    // Shorten until the phone accepts it.
    for (const size of [72,64,56,48,40,32,24,16]) {
      if (field.maxLength > 0 && size > field.maxLength) continue
      field.value = long.slice(0,size).trim()
      field.dispatchEvent(new Event('input',{bubbles:true}))
      field.dispatchEvent(new Event('change',{bubbles:true}))
      send.click()
      if (entry !== undefined) break
    }
  }
  if (entry === undefined) send.click()
  if (cleanup) cleanup()
  root.remove()
  if (entry === undefined) throw Error(game.id+' controller sent nothing for: '+prompt)
  return entry
}

function audit() {
  const root = document.querySelector('#partyRound')
  const issues = [], label = el => el.tagName.toLowerCase()+(el.id?'#'+el.id:el.className?'.'+el.className:'')
  const add = (what,el) => issues.push(what+' '+label(el)+' "'+(el.textContent ?? '').trim().slice(0,45)+'"')
  const outside = (r,b,slack) => r.left<b.left-slack || r.right>b.right+slack || r.top<b.top-slack || r.bottom>b.bottom+slack
  const words = el => {
    const boxes = [], walk = document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
    while (walk.nextNode()) {
      if (!walk.currentNode.data.trim()) continue
      const range = document.createRange()
      range.selectNodeContents(walk.currentNode)
      for (const box of range.getClientRects()) if (box.width) boxes.push([box,walk.currentNode.parentElement])
    }
    return boxes
  }
  const screen = {left:0,top:0,right:innerWidth,bottom:innerHeight}
  const rows = [...root.children].filter(el => el.offsetHeight && !['absolute','fixed'].includes(getComputedStyle(el).position))
  rows.forEach((el,i) => {
    if (outside(el.getBoundingClientRect(),screen,1)) add('off screen',el)
    if (i && el.getBoundingClientRect().top < rows[i-1].getBoundingClientRect().bottom-1) add('overlapping',el)
  })
  const main = root.querySelector('main')
  if (main.scrollHeight > main.clientHeight+1 || main.scrollWidth > main.clientWidth+1)
    add('cards need '+main.scrollWidth+'x'+main.scrollHeight+' in '+main.clientWidth+'x'+main.clientHeight,main)
  const timer=root.querySelector('#countdown:not([hidden])')
  if(timer){
    const box=timer.getBoundingClientRect()
    if (outside(box,screen,1)) add('timer off screen',timer)
    for(const row of rows) for(const [rect,el] of words(row)){
      if(rect.right>box.left && rect.left<box.right && rect.top<box.bottom && rect.bottom>box.top) add('timer covers',el)
    }
  }
  // Game controls must stay off the stage until requested.
  if (root.querySelector('#tvControls:not([hidden])')) add('controls on stage',root)
  for (const show of root.querySelectorAll('.doorstep .frontPage,.stage')) {
    const box = show.getBoundingClientRect()
    if (outside(box,screen,1)) add('show off screen',show)
    for (const [rect,el] of words(show)) if (outside(rect,el.closest('.before') ? screen : box,2)) add('text outside the show',el)
  }
  for (const card of root.querySelectorAll('article')) {
    const box = card.getBoundingClientRect()
    for (const el of card.querySelectorAll('button,img,canvas,small,meter,b,p'))
      if (el.offsetHeight && outside(el.getBoundingClientRect(),box,2)) add('outside its card',el)
    // A line clamp is a choice to trim, with an ellipsis. Everything else has to fit.
    const trims = el => getComputedStyle(el).webkitLineClamp !== 'none'
    for (const [rect,el] of words(card)) {
      if (trims(el)) continue
      // Names are meant to trim. Their cut is checked below.
      if (el.tagName !== 'B' && outside(rect,box,2)) add('text outside its card',el)
      if (parseFloat(getComputedStyle(el).fontSize) < 13) add('tiny text',el)
    }
    for (const el of card.querySelectorAll('*')) {
      const hides = /hidden|clip|auto|scroll/.test(getComputedStyle(el).overflow)
      if (hides && !trims(el) && el.offsetHeight && (el.scrollWidth > el.clientWidth+1 || el.scrollHeight > el.clientHeight+5) &&
        !el.textContent.includes('Wilhelmina')) add('cut off',el)
    }
  }
  return [...new Set(issues)]
}

window.ids = games.filter(g => g.play || g.round).map(g => g.id)
window.play = async (id, size, matches) => {
  const game = games.find(g => g.id === id)
  const players = Math.min(game.maxPlayers,Math.max(size,game.minPlayers))
  const room = { round:undefined, host:{name:names[4]}, seats:Array.from({length:players},(_,i) =>
    ({number:i+1,i:(i*3)%game.cast.length,name:names[i],online:true,local:false})) }
  // Three slots can repeat on a roster whose size is divisible by three. Keep them distinct.
  if (new Set(room.seats.map(s => s.i)).size < players) room.seats.forEach((s,i) => { s.i = i })
  const view = roundScreen(scene,{room,publish(){ view.update() }},game,{audio:() => .6,mute:{on:() => true,toggle(){}}})
  const check = async stage => {
    await document.fonts.ready
    await Promise.all([...document.querySelectorAll('#partyRound img')].map(img => img.decode().catch(() => {})))
    await tick()
    if(stage.endsWith('-write') || stage.endsWith('-vote')){
      const timer=document.querySelector('#countdown[data-paused]:not([hidden])')
      if(!timer?.offsetHeight || !timer.getAttribute('aria-label')?.startsWith('Paused,') || timer.style.getPropertyValue('--time')!=='100%')
        throw Error(id+' missing paused countdown on '+stage)
    }
    await window.report(id+'-'+players+'-'+stage,audit())
  }
  const next = () => document.querySelector('#partyRound #next').click()
  /** The two longest names drop out, so the TV waits for them and offers to go on. */
  const missing = async (stage, seats) => {
    const gone = room.seats.filter(p => seats.includes(p.number))
    gone.forEach(p => { p.online = false; p.lost = Date.now()-31000 })
    view.update()
    if (!document.querySelector('#skip') || !document.querySelector('strong.waiting')) throw Error(id+' has no way on: '+stage)
    await check(stage)
    gone.forEach(p => { p.online = true; delete p.lost })
    view.update()
    if (document.querySelector('#skip,strong.waiting')) throw Error(id+' still waits: '+stage)
  }
  view.start()
  await check('guide')
  next()
  document.querySelector('#partyRound #pause').click()
  if (game.play) {
    // Steps may come in any order, so follow the round and answer whatever it asks.
    const length = game.play.rounds?.(players) ?? game.rounds ?? 1
    for (let n=1; n<=matches*length; n++) {
      const round = room.round
      await check(n+'-brief')
      if (players > 4 && round.held) await missing(n+'-brief-away',[3,5])
      next()
      for (let guard=0; round.phase !== 'result'; guard++) {
        if (guard > 200) throw Error(id+' never ends')
        const stage = n+'-step'+(round.index+1)
        if (round.revealing) {
          await check(stage+'-reveal')
          next()
          continue
        }
        if (round.held) {
          await check(stage+'-held')
          if (n === 1 && round.current.cards?.playing) {
            const pause = () => document.querySelector('#partyRound #pause').click()
            pause()
            for (let t=0; t<40 && !document.querySelector('section.stage .on'); t++) await new Promise(done => setTimeout(done,100))
            if (!document.querySelector('section.stage .on')) throw Error(id+' has no show')
            await check(stage+'-show')
            pause()
          }
          next()
        }
        await check(stage)
        // The longest line about late players.
        Object.defineProperty(round,'nudgeAfter',{value:0,configurable:true})
        view.update()
        await check(stage+'-late')
        delete round.nudgeAfter
        view.update()
        // Two people drop out while everybody else has answered.
        const away = !round.index && players > 4 ? [3,5] : [], crowd = [...round.crowd]
        for (const {number} of crowd.sort((a,b) => away.includes(a.number)-away.includes(b.number))) {
          if (number === away[0]) {
            view.update()
            await missing(stage+'-away',away)
          }
          const {name,index,prompt} = round.view(number).step
          // The longest thing the phone lets people send.
          const texts = [72,64,56,48,40,32,24,16,8].map(size => number+' '+long.slice(0,size-2).trim())
          // Odd rounds pile on one player, even rounds scatter the votes. The last one spares a hidden role.
          const spared = (n-1)%length === length-1 ? round.rules.hidden?.seat : undefined
          const suspects = prompt.entries?.map(e => e.seat).filter(seat => seat !== spared)
          const value = suspects ? suspects.includes(5) && n%2 ? 5 : suspects[n%2 ? 0 : number%suspects.length] :
            sample(game.play.steps[name],prompt,number,texts)
          const issue = round.act(number,'step:'+round.id+':'+index,value)
          if (issue) throw Error(id+' '+stage+' refused: '+issue)
        }
        if (players === 10) round.standIn = () => true
        view.update()
        next()
      }
      if (round.held) {
        await check(n+'-suspense')
        next()
      }
      await check(n+'-result')
      if (players > 4) await missing(n+'-result-away',[3,5])
      // Round one has a single winner, who performs again if the game wants it.
      if (n === 1 && round.rules.encore !== undefined) {
        const pause = () => document.querySelector('#partyRound #pause').click()
        pause()
        for (let t=0; t<25 && !document.querySelector('section.stage'); t++) await new Promise(done => setTimeout(done,100))
        if (!!document.querySelector('section.stage') !== round.rules.encore) throw Error(id+' encore at '+players+' players')
        if (round.rules.encore) await check(n+'-encore')
        pause()
      }
      next()
      if (n%length) continue
      await check('final')
      room.round.podium = true
      view.update()
      await check('final-rematch')
      if (n < matches*length) next()
    }
    document.querySelector('#partyRound #return').click()
    if (document.querySelector('#partyRound')) throw Error(id+' did not return to the lobby')
    return
  }
  for (let n=1; n<=matches*game.rounds; n++) {
    const round = room.round, act = (seat,phase,value) => {
      const issue = round.act(seat,phase+':'+round.id,value)
      if (issue) throw Error(id+' '+phase+' refused: '+issue)
    }
    if (round?.phase !== 'write') throw Error(id+' did not start round '+n)
    if (!document.querySelector('#brief') || round.held!==((n-1)%game.rounds===0)) throw Error(id+' wrong brief or controller state '+n)
    await check(n+'-brief')
    if (players > 4 && round.held) await missing(n+'-brief-away',[3,5])
    next()
    const entries = room.seats.map(({number}) => answer(game,round.rules.prompt(number),round.rules.variant,number))
    // The first card reworks its face from round two in the last edition.
    const rework = id === 'front-page-faces' && n%game.rounds === 0
    if (rework) {
      const first=round.order[0]-1
      entries[first]='2|'+entries[first]
    }
    entries.slice(1).forEach((entry,i) => act(i+2,'write',entry))
    view.update()
    await check(n+'-write')
    // The longest line about late players.
    round.entries.clear()
    round.rules.nudgeAfter = 0
    view.update()
    await check(n+'-nudge')
    entries.slice(1).forEach((entry,i) => act(i+2,'write',entry))
    if (players > 4) await missing(n+'-write-away',[1])
    act(1,'write',entries[0])
    view.update()
    next()
    await check(n+'-reveal')
    if (rework) {
      const pause = () => document.querySelector('#partyRound #pause').click()
      pause()
      for (let t=0; t<40 && !document.querySelector('.doorstep'); t++) await new Promise(done => setTimeout(done,100))
      if (document.querySelectorAll('.doorstep .before').length !== 1) throw Error('No BEFORE picture for a reworked face')
      await check(n+'-before')
      pause()
    }
    next()
    await check(n+'-vote')
    // Odd rounds pile on seat 5 or 2, even rounds scatter the votes.
    const target = players > 4 ? 5 : 2
    for (const {number} of room.seats) act(number,'vote',n%2 && number !== target ? target : number%players+1)
    // The last Copycats round lets the odd cat off without a single vote.
    if (round.rules.odd && n%4 === 0) for (const {number} of room.seats)
      round.votes.set(number,room.seats.find(s => s.number !== number && s.number !== round.rules.odd).number)
    if(players===10)round.players.forEach(p=>round.timedOut.add(p.number))
    view.update()
    next()
    await check(n+'-suspense')
    next()
    await check(n+'-result')
    if (players > 4) await missing(n+'-result-away',[3,5])
    if (n === 1 && !round.rules.odd) {
      const pause = () => document.querySelector('#partyRound #pause').click()
      pause()
      for (let t=0; t<40 && !document.querySelector('.doorstep'); t++) await new Promise(done => setTimeout(done,100))
      if (!document.querySelector('.doorstep')) throw Error(id+' has no encore')
      await check(n+'-encore')
      pause()
    }
    next()
    if (n%game.rounds === 0) {
      await check('final')
      room.round.podium = true
      view.update()
      await check('final-rematch')
      if (n < matches*game.rounds) next()
    }
  }
  document.querySelector('#partyRound #return').click()
  if (document.querySelector('#partyRound')) throw Error(id+' did not return to the lobby')
}
`

async function run() {
  const began = Date.now()
  const server = makeHost(false)
  server.listen(0)
  await once(server,'listening')
  const base = 'http://localhost:'+(server.address() as AddressInfo).port+'/'
  const root = path.resolve(__dirname,'..')
  const script = buildSync({
    stdin:{contents:harness,resolveDir:root,loader:'js'}, absWorkingDir:root, bundle:true, write:false,
    alias:{tone:'tone/build/esm/index.js'}, target:'es2022', format:'iife', logLevel:'error',
    define:{__CAST_VERSIONS__:'{}',__LIVE_SPRITES__:'false'}
  }).outputFiles[0].text
  const browser = await launch()
  try {
    const page = await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'})
    const problems:string[] = []
    let screens = 0
    page.on('pageerror',e => problems.push(e.message))
    await page.route('**/harness.html',route => route.fulfill({contentType:'text/html',
      body:'<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><link rel="stylesheet" href="round.css"><style>body{margin:0;overflow:hidden}@font-face{font-family:Lilita;src:url("fonts/title.woff2")}@font-face{font-family:Nunito;src:url("fonts/body.woff2")}</style><body>'}))
    await page.exposeFunction('report',async (stage:string,issues:string[]) => {
      screens++
      problems.push(...issues.map(issue => stage+': '+issue))
      if (process.env.SOFA_PREVIEW && (issues.length || /guide|final|-[1-4]-/.test(stage)))
        await page.screenshot({path:path.join(process.env.SOFA_PREVIEW,'ten-'+stage+'.png')})
    })
    await page.goto(base+'harness.html')
    await page.addScriptTag({content:script})
    const ids = await page.evaluate('window.ids') as string[]
    for (const id of ids) {
      if (process.env.SOFA_GAME && process.env.SOFA_GAME !== id) continue
      // A second full table match reaches later prompts too.
      for (const [size,matches] of [[3,1],[5,1],[10,2]])
        await page.evaluate('window.play('+JSON.stringify(id)+','+size+','+matches+')')
      console.log(id+' laid out for small, medium and full tables.')
    }
    assert.ok(screens > 0,'Unknown SOFA_GAME')
    assert.deepEqual(problems,[])
    console.log(screens+' TV screens fit at 1280x720 in '+Math.round((Date.now()-began)/1000)+' s.')
  } finally {
    await browser.close()
    server.close()
  }
}
run().then(() => process.exit(0),e => { console.error(e); process.exit(1) })
