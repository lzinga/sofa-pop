import type { ButtonStyle } from './Button'
import { PartyScene, W, H } from './PartyScene'

type Action = ButtonStyle & {
  text: string
  run: () => void
  size: number
  fill?: number
  inset?: number
}

type MenuLayout = {width:number; height:number; slots:Record<string,number[]>}

/** Match button positions to the native dimensions of the source illustration. */
export function illustratedMenu(scene: PartyScene, layout:MenuLayout, actions: Record<string,Action>) {
  const {width,height,slots} = layout
  for (const [name,action] of Object.entries(actions)) {
    if (!slots[name]) throw Error('No '+name+' slot in '+scene.scene.key)
    const [x,y,w,h] = slots[name]
    scene.button((x+w/2)*W/width,(y+h/2)*H/height-4,
      Math.round(w*W/width)-(action.inset ?? 24),action.text,action.run,action.fill,
      Math.round(h*H/height)-23,action.size,{...action,printed:true})
  }
}
