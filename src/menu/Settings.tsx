import { useReducer } from 'preact/hooks'
import { menu } from '../../core/menu/menu'
import { Button, Panel } from '../../core/menu/parts'
import { preferences } from '../../core/preferences'
import { levels } from '../sound'
import { desktop } from '../connection'

export const settings = () => menu.open('Settings',<Settings/>)

function Settings() {
  const [,redraw] = useReducer<number,void>(n => n+1,0)
  const set:typeof levels.set = change => {
    levels.set(change)
    menu.draw()
    redraw()
  }
  const {sound,announcer,mix,captions,timerSounds} = levels, {motion} = preferences
  const channels={volume:'Master',music:'Music',effects:'Effects',voice:'Announcer'}
  return <Panel title="Settings" width={1060} height={712} class="settings">
    <div class="mix">
      <div class="channels">
        {(Object.keys(channels) as (keyof typeof channels)[]).map(key=>{
          const steps=Math.round(mix[key]*10)
          const change=(n:number)=>set({[key]:(steps+n)/10})
          return <div key={key} role="group" aria-label={channels[key]+' volume'}>
            <div class="meter">
              <span>{channels[key]}</span><span>{steps*10}%</span>
              <i style={{'--level':steps*10+'%'}}/>
            </div>
            <Button onClick={()=>change(-1)}>−</Button>
            <Button onClick={()=>change(1)}>+</Button>
          </div>
        })}
      </div>
      <div class="switches">
        <Button onClick={() => set({sound:!sound})}>{sound ? 'Sound on' : 'Sound off'}</Button>
        <Button onClick={() => set({announcer:!announcer})}>{announcer ? 'Announcer on' : 'Announcer off'}</Button>
        <Button onClick={() => set({captions:!captions})}>{captions ? 'Host captions on' : 'Host captions off'}</Button>
        <Button onClick={() => set({timerSounds:!timerSounds})}>{timerSounds ? 'Timer sounds on' : 'Timer sounds off'}</Button>
        <Button onClick={() => set({motion:!motion})}>{motion ? 'Full motion' : 'Less motion'}</Button>
      </div>
    </div>
    <footer>
      {window.__LOCAL_TOOLS__ && desktop && <Button class="studio" onClick={() => window.open('studio.html','_blank','noopener')}>Sound studio</Button>}
      <Button class="gold" onClick={() => menu.dismiss()}>Done</Button>
    </footer>
  </Panel>
}
