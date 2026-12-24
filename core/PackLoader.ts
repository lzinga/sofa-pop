import Phaser from 'phaser'
import { PartyScene, W, H, light, gold } from './PartyScene'

export interface PackFile {
  type: string
  key: string
  url?: string
  textureURL?: string
  atlasURL?: string
  frames?: string[]
}
export interface Destination {
  label: string
  files: PackFile[]
  fallback?: string
}
export type Transition = 'fade' | 'wipe' | 'zoom'
export interface Route { target: string }

/** Only the outgoing screen's unique textures are released. Common files stay warm. */
export class PackLoader extends PartyScene {
  private activeFiles: PackFile[] = []
  private target!: string
  private destination!: Destination
  private loading?: Phaser.GameObjects.Container
  private failures = new Set<string>()
  constructor(private routes: Record<string,Destination>) { super('loading') }

  init(data?: Route) {
    super.init()
    this.target = data?.target ?? 'home'
    this.destination = this.routes[this.target]
    if (!this.destination) throw Error('No route registered for '+this.target)
    this.failures.clear()
    this.loading = undefined
    const wanted = this.destination.files
    const release = this.activeFiles.filter(old => this.textures.exists(old.key) &&
      !wanted.some(item => item.key === old.key && item.type === old.type &&
        item.url === old.url && item.textureURL === old.textureURL && item.atlasURL === old.atlasURL))
    if (release.length) this.load.removePack({ assets:{files:release} })
    this.activeFiles = wanted
  }

  private ready(file: PackFile) {
    if (!this.textures.exists(file.key)) return false
    return !file.frames || file.frames.every(frame => this.textures.get(file.key).has(frame))
  }

  preload() {
    const missing = this.activeFiles.filter(file => !this.ready(file))
    if (!missing.length) return
    for (const file of missing) if (this.textures.exists(file.key)) this.textures.remove(file.key)
    const group = this.loading = this.group(W/2,H/2)
    this.label(0,-78,'Loading '+this.destination.label+'…',52,light,group)
    group.add(this.add.rectangle(0,10,526,24,0x67455e))
    const bar = this.add.rectangle(-263,10,526,24,gold).setOrigin(0,.5).setScale(0,1)
    const progress = this.label(0,72,'0%',26,light,group,true)
    group.add(bar)
    this.load.on(Phaser.Loader.Events.PROGRESS,(p:number) => {
      const value = Math.max(bar.scaleX,Math.min(.99,p))
      bar.setScale(value,1)
      progress.setText(Math.round(value*100)+'%')
    })
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR,(file:Phaser.Loader.File) => this.failures.add(file.key))
    // Parse the bundled object directly. No extra JSON cache key is needed on retries.
    this.load.addPack({assets:{files:missing.map(file => ({...file}))}})
  }

  create() {
    this.loading?.destroy()
    if (this.activeFiles.every(file => this.ready(file)) && !this.failures.size) {
      this.scene.start(this.target)
      return
    }
    const {label,fallback} = this.destination
    this.describe('Could not load '+label+'. Retry')
    this.title(W/2,275,'Couldn’t load '+label,66)
    this.label(W/2,408,'Check your connection and try again.',34,light,this.stage,true)
    const retry = () => this.scene.restart({target:this.target})
    this.button(fallback ? 652 : 800,538,240,'Retry',retry,gold)
    if (fallback) {
      const leave = () => this.scene.restart({target:fallback})
      this.back(leave)
      this.button(948,538,245,'Go back',leave)
    }
  }
}
