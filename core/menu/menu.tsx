import { render, type ComponentChildren, type FunctionComponent } from 'preact'
import { useLayoutEffect, useRef } from 'preact/hooks'
import type { ButtonSounds, Feedback } from '../feedback'
import { preferences } from '../preferences'
import { remote, type Remote } from '../remote'
import { Button, Message, Screen, Title } from './parts'

/** One screen between the rounds, such as the shelf or a lobby. */
export interface MenuPage {
  id:string
  /** Names it while it loads: "Loading game shelf…" */
  label:string
  /** Pictures to load before it appears. */
  files?():string[]
  /** Where "Go back" leads when they cannot load. */
  fallback?:string
  sounds?:ButtonSounds
  /** Runs when it appears, for example to start its music. */
  enter?():void
  view:FunctionComponent
}
export type Change = 'fade'|'wipe'|'zoom'
type Panel = { title:string; content:ComponentChildren; back():void }

/** Milliseconds, the same as in menu.scss. */
const leave:Record<Change,number> = { fade:150,zoom:150,wipe:165 }

/**
 * Everything on the TV except the rounds: one page at a time and at most one panel over it.
 * A page starts with <Screen>, a panel with <Panel>. Both are ordinary JSX.
 */
class Menu {
  private root?:HTMLElement
  private pages = new Map<string,MenuPage>()
  private input?:Remote
  private cue:(sound:Feedback,theme:ButtonSounds)=>void = () => {}
  private page?:MenuPage
  private visit = 0
  private panel?:Panel
  private opened = 0
  private returnTo?:HTMLElement
  private leaving?:Change
  private covered = false
  /** Pictures of the page on screen. Holding them keeps them in memory. */
  private art = new Map<string,HTMLImageElement>()
  /** Back on this page, and what happens when a button gets the focus. Screen sets them. */
  leave?:()=>void
  focused?:(button:HTMLElement)=>void

  start(stage:HTMLElement,pages:MenuPage[],cue:(sound:Feedback,theme:ButtonSounds)=>void,first='home') {
    this.root = document.createElement('div')
    this.root.id = 'menu'
    this.root.setAttribute('role','application')
    stage.append(this.root)
    this.pages = new Map(pages.map(page => [page.id,page]))
    this.cue = cue
    this.input = remote(this.root,{
      cue:sound => cue(sound,this.page?.sounds ?? {}),
      back:() => this.panel ? this.panel.back() : this.leave?.(),
      focus:button => { if (!this.panel) this.focused?.(button) },
      main:() => this.panel ? null : this.root!.querySelector<HTMLElement>('[data-main]:enabled')
    })
    void this.show(first)
  }

  /** Opens another page. */
  go(target:string,change:Change='fade') {
    if (this.leaving) return
    if (!preferences.motion) return void this.show(target)
    this.leaving = change
    this.draw()
    setTimeout(() => void this.show(target),leave[change])
  }

  private async show(target:string) {
    const page = this.pages.get(target)
    if (!page) throw Error('There is no page '+target)
    const files = page.files?.() ?? []
    for (const file of this.art.keys()) if (!files.includes(file)) this.art.delete(file)
    const missing = files.filter(file => !this.art.has(file))
    if (missing.length) {
      let done = 0
      const loading = () => this.enter({id:'loading',label:page.label,view:() => <Loading label={page.label} part={done/missing.length}/>})
      loading()
      const visit = this.visit
      const results = await Promise.allSettled(missing.map(async file => {
        const image = new Image()
        image.src = file
        await image.decode()
        this.art.set(file,image)
        done++
        this.draw()
      }))
      if (this.visit !== visit) return
      if (results.some(result => result.status === 'rejected'))
        return this.enter({id:'loading',label:page.label,view:() => <Failed page={page}/>})
    }
    this.enter(page)
  }
  private enter(page:MenuPage) {
    this.input?.select()
    this.page = page
    this.visit++
    this.leaving = this.panel = this.returnTo = this.leave = this.focused = undefined
    this.root!.dataset.scene = page.id
    this.root!.removeAttribute('aria-description')
    this.describe(page.id)
    page.enter?.()
    this.draw()
  }

  /** What a screen reader says about the page. */
  describe(text:string) { this.root?.setAttribute('aria-label',text) }
  /** The same for the panel over it. */
  describePanel(text:string) { this.root?.setAttribute('aria-description',text) }

  get panelOpen() { return !!this.panel }
  /** Shows a <Panel> over the page. Focus stays inside until it closes. */
  open(title:string,content:ComponentChildren,back=() => this.dismiss()) {
    if (!this.panel) this.returnTo = this.input?.focused
    this.input?.select()
    this.panel = {title,content,back}
    this.opened++
    this.describePanel(title)
    this.draw()
  }
  dismiss() {
    if (!this.panel) return
    this.input?.select()
    this.panel = undefined
    this.root!.removeAttribute('aria-description')
    this.draw()
    const control = this.returnTo as HTMLButtonElement|undefined
    this.returnTo = undefined
    if (control?.isConnected && !control.disabled) this.input?.select(control)
  }
  message(title:string,body:string) { this.open(title,<Message title={title}>{body}</Message>) }

  /** A round or the rules cover the menu and take its input. */
  cover(on:boolean) {
    this.covered = on
    this.draw()
  }

  /** Draws again, for example after a setting changed. */
  draw() {
    const {root,page,panel,leaving} = this
    if (!root || !page) return
    root.inert = this.covered || !!leaving
    root.classList.toggle('motion',preferences.motion)
    root.classList.toggle('covered',this.covered)
    const View = page.view
    render(<>
      <div class="frame" inert={!!panel} data-leaving={leaving} key={this.visit}><View/></div>
      {panel && <div class="layer" key={'panel'+this.opened} data-leaving={leaving}>{panel.content}</div>}
      {leaving === 'wipe' && <i class="curtain" key="curtain"/>}
    </>,root)
  }
}
/** The menu of this TV. */
export const menu = new Menu()

const Loading = ({label,part}:{label:string; part:number}) => <div class="page loading">
  <p>Loading {label}…</p>
  <i style={{'--part':part}}/>
  <small>{Math.round(part*100)}%</small>
</div>

function Failed({page}:{page:MenuPage}) {
  const {label,fallback} = page
  const back = fallback ? () => menu.go(fallback) : undefined
  return <Screen label={'Could not load '+label+'. Retry'} back={back} class="failed">
    <Title size={66}>{'Couldn’t load '+label}</Title>
    <p>Check your connection and try again.</p>
    <footer>
      <Button class="gold" onClick={() => menu.go(page.id)}>Retry</Button>
      {back && <Button onClick={back}>Go back</Button>}
    </footer>
  </Screen>
}

/** Calls step for every frame while running, with the milliseconds since the last one. */
export function useFrame(step:(ms:number)=>void,running:boolean) {
  const latest = useRef(step)
  latest.current = step
  useLayoutEffect(() => {
    if (!running) return
    let last = performance.now(), frame = requestAnimationFrame(function next(now) {
      latest.current(Math.max(0,now-last))
      last = now
      frame = requestAnimationFrame(next)
    })
    return () => cancelAnimationFrame(frame)
  },[running])
}
