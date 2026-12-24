import type { MusicState } from './audio'
import { roundScreen } from './RoundScreen'
import type { ButtonSounds, RoundEffect } from './feedback'
import type { Config, Seat } from './net'
import { castSheet, network, type LobbyGame } from './game'
import { dark, gold, ink, light, PartyScene, paper } from './PartyScene'
import { backdrop, sparkle } from './graphics'
import { playerGrid, type Pose, type Cast } from './PlayerGrid'
import { joinPanel } from './JoinPanel'
import { editName } from './NameEditor'
import { Session } from './Session'

export interface LobbySpec {
  manifest: LobbyGame
  score?:(state:MusicState)=>void
  roundAudio?: (active:boolean)=>number
  effect?: (event:RoundEffect)=>void
  duck?: (quiet:boolean)=>void
  connection?: () => Config
  buttonSounds?: ButtonSounds
  poses: Record<string,Pose>
  background: [string,string]
  decorate?: (scene:PartyScene)=>void
  cheer: string
  picker: string
  music: () => void
  sound: (index: number) => void
  settings: (scene: PartyScene) => void
  leave: (scene: PartyScene) => void
}

export class LobbyScene extends PartyScene {
  constructor(private spec: LobbySpec) {
    super(spec.manifest.id+'-lobby')
    this.buttonSounds = spec.buttonSounds ?? {}
  }

  create() {
    const { manifest, poses, background, sound, music, settings, leave } = this.spec
    const cast = manifest.cast.map(c => ({ ...c, texture: castSheet(manifest.id) }))
    music()
    backdrop(this,...background)
    this.spec.decorate?.(this)
    const session = new Session(manifest,cast.map(c => c.name),manifest.lobby,this.spec.connection?.() ?? network(),
      () => redraw(),(number,action) => grid.react(number,action))
    const room = session.room
    const end = () => {
      this.open('End this game?',790,408)
      this.label(800,450,'Everyone will need to scan a new code.',32,dark,this.panel,true)
      this.button(655,575,230,'Stay',() => this.dismiss())
      this.button(945,575,238,'End game',() => leave(this),gold)
    }
    this.back(end)
    this.button(166,80,210,'End game',end)
    this.button(1440,80,190,'Settings',() => settings(this))
    this.title(800,71,manifest.title,85,manifest.accent)
    sparkle(this,566,90,28)
    sparkle(this,1034,57,28)
    const drawCode = joinPanel(this,268,465,session)
    this.plate(1017,465,973,612,ink,35)
    const count = this.label(566,216,'',41,light).setOrigin(0,.5)
    const lock = this.button(1356,215,216,'Lock room',() => session.toggleLock(),paper,55,27)
    const grid = playerGrid(this,cast,manifest.maxPlayers,poses,sound,seat => this.remove(session,seat))
    const rounds = this.spec.roundAudio && manifest.round ? roundScreen(this,session,manifest,{
      audio:this.spec.roundAudio,effect:this.spec.effect,duck:this.spec.duck}) : undefined
    const add = this.button(884,701,243,rounds?'Start round':'+ Join here',() => {
      if (rounds) rounds.start()
      else this.pick(session,cast)
    },gold)
    this.prefer(add.group)
    const cheer = this.button(1153,701,211,'Cheer!',() => {
      for (const seat of room.seats) grid.react(seat.number,this.spec.cheer)
    })
    const guidance=this.label(800,844,'Lobby preview   •   Select a player to manage their seat.',28,light,this.stage,true)
    const redraw = () => {
      const seats = room.seats
      const total = seats.length+' / '+manifest.maxPlayers+' joined'
      const open = !room.locked && seats.length < manifest.maxPlayers
      count.setText(total)
      lock.label.setText(room.locked ? 'Unlock room' : 'Lock room')
      if(rounds) {
        const away=seats.some(p=>!p.online)
        const remaining=manifest.minPlayers-seats.length
        add.enabled(!away && remaining<=0)
        guidance.setText(away?'Reconnect saved seats or select a player to free their seat.':
          remaining>0?(session.practice?'Choose characters   •   ':'Join on a phone   •   ')+remaining+' more to start':'Everyone in? Start a round when you’re ready!')
        rounds.update()
        const current=room.round
        this.spec.score?.(current ? {
          phase:current.phase,progress:current.progress.size/current.players.length,
          variant:current.rules.variant,caught:current.caught
        } : {phase:'lobby',progress:0})
      } else add.enabled(open)
      cheer.enabled(seats.length > 0)
      grid.update(seats)
      drawCode()
      this.describe([manifest.title,session.status,room.code,total,room.locked ? 'locked' : 'open',
        ...seats.map(seat => seat.name+(seat.online ? '' : ' (saved)'))].join(', '))
    }
    const hide = (e: PageTransitionEvent) => e.persisted ? session.suspend() : session.close()
    const show = (e: PageTransitionEvent) => { if (e.persisted) void session.connect() }
    window.addEventListener('pagehide',hide)
    window.addEventListener('pageshow',show)
    this.events.once('shutdown', () => {
      window.removeEventListener('pagehide',hide)
      window.removeEventListener('pageshow',show)
      session.close()
    })
    void session.connect()
  }

  private remove(session: Session, seat: Seat) {
    this.open(seat.local ? 'TV player' : 'Free this seat?',790,408)
    const label = this.label(800,433,seat.name,43)
    if (label.width > 672) label.setScale(672/label.width)
    this.label(800,490,'Seat '+seat.number,27,dark,this.panel,true)
    this.button(seat.local ? 558 : 655,575,seat.local ? 190 : 230,'Cancel',() => this.dismiss())
    if (seat.local) this.button(800,575,206,'Rename',() => {
      editName(this,seat.name,name => {
        if (name === null) return this.remove(session,seat)
        const issue = session.renameLocal(seat,name)
        if (issue) this.message('Try again',issue)
      })
    })
    this.button(seat.local ? 1042 : 945,575,seat.local ? 190 : 238,'Remove',() => {
      if (session.room.seats.includes(seat)) session.remove(seat.number)
      this.dismiss()
    },gold)
  }

  private pick(session: Session, cast: Cast, name = '') {
    if (session.room.seats.length >= this.spec.manifest.maxPlayers) return this.message('Room full','All seats are taken.')
    const free = cast.map((c,i) => ({...c,i})).filter(c => !session.room.seats.some(seat => seat.i === c.i))
    const compact = free.length>14
    const gap = compact?140:167
    const columns = Math.min(compact?Math.ceil(free.length/3):7,free.length)
    const singleRow = free.length <= columns
    const adjust = singleRow ? 83 : 0
    this.open(this.spec.picker,Math.max(720,columns*gap+121),compact?780:660-2*adjust)
    const change = this.button(800,compact?211:271+adjust,550,name ? 'Name: '+name : 'Use a custom name',() => {
      editName(this,name,next => this.pick(session,cast,next ?? name))
    },gold,55)
    if (change.label.width > 504) change.label.setScale(504/change.label.width)
    free.forEach(({texture,id,i,name:label},j) => {
      const row = Math.floor(j/columns), n = Math.min(columns,free.length-row*columns)
      const x = 800+(j%columns-(n-1)/2)*gap, y = compact?326+row*151:410+row*174+adjust
      const size=compact?99:117
      this.panel.add(this.add.image(x,y-17,texture,id).setDisplaySize(size,size))
      this.label(x,y+55,label,26)
      this.hit(x,y,compact?132:144,compact?140:153,() => {
        this.dismiss()
        const issue = session.add(i,name)
        if (issue) this.message('Try again',issue)
      },18)
    })
    this.button(800,compact?770:710-adjust,210,'Cancel',() => this.dismiss(),paper,52)
  }
}
