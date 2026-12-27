import { useReducer } from 'preact/hooks'
import { menu } from '../../core/menu/menu'
import { Button, Panel } from '../../core/menu/parts'
import { preferences } from '../../core/preferences'
import { levels } from '../sound'

export const settings = () => menu.open('Settings',<Settings/>)

function Settings() {
  const [,redraw] = useReducer<number,void>(n => n+1,0)
  const set:typeof levels.set = change => {
    levels.set(change)
    menu.draw()
    redraw()
  }
  const {sound,announcer} = levels, {motion} = preferences, steps = Math.round(levels.volume*10)
  return <Panel title="Settings" width={780} height={590} class="settings">
    <div class="volume">
      <Button onClick={() => set({volume:(steps-1)/10})}>−</Button>
      <strong>Volume   {steps*10}%</strong>
      <Button onClick={() => set({volume:(steps+1)/10})}>+</Button>
    </div>
    <div>
      <Button onClick={() => set({sound:!sound})}>{sound ? 'Sound on' : 'Sound off'}</Button>
      <Button class="voice" onClick={() => set({announcer:!announcer})}>{announcer ? 'Announcer on' : 'Announcer off'}</Button>
      <Button onClick={() => set({motion:!motion})}>{motion ? 'Full motion' : 'Less motion'}</Button>
    </div>
    <Button class="studio" onClick={() => window.open('studio.html','_blank','noopener')}>Sound studio</Button>
    <footer><Button class="gold" onClick={() => menu.dismiss()}>Done</Button></footer>
  </Panel>
}
