import { useLayoutEffect, useRef, useState } from 'preact/hooks'
import { graphemes, playerName } from '../net'
import { menu } from './menu'
import { Button, Fit, Panel } from './parts'

const rows = ['qwertyuiop',"asdfghjkl'",'zxcvbnm-!.','1234567890']

/** A keyboard for the remote. A real one types too. */
export function editName(initial:string,done:(name:string|null)=>void) {
  const finish = (name:string|null) => { menu.dismiss(); done(name) }
  menu.open('Player name',<NameEditor initial={initial} finish={finish}/>,() => finish(null))
}

function NameEditor({initial,finish}:{initial:string; finish(name:string|null):void}) {
  const [draft,setDraft] = useState(initial), [upper,setUpper] = useState(!initial), [error,setError] = useState('')
  function change(next:string) {
    if (graphemes(next).length > 24) return setError('24 characters maximum')
    if (playerName(next) === null) return setError('Choose a name without network addresses')
    setError('')
    setDraft(next)
    setUpper(!next || next.endsWith(' '))
  }
  const erase = () => change(graphemes(draft).slice(0,-1).join(''))
  const hint = error || graphemes(draft).length+' / 24   •   Leave blank for the character name'
  useLayoutEffect(() => menu.describePanel('Player name, '+(draft || 'Use character name')+', '+hint))

  const latest = useRef({change,erase,draft})
  latest.current = {change,erase,draft}
  useLayoutEffect(() => {
    const type = (e:KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return
      if (e.key !== 'Backspace' && Array.from(e.key).length !== 1) return
      e.preventDefault()
      // The space bar writes a space here instead of pressing a button.
      e.stopImmediatePropagation()
      if (e.type !== 'keydown') return
      const {change,erase,draft} = latest.current
      if (e.key === 'Backspace') erase()
      else change(draft+e.key)
    }
    window.addEventListener('keydown',type,true)
    window.addEventListener('keyup',type,true)
    return () => {
      window.removeEventListener('keydown',type,true)
      window.removeEventListener('keyup',type,true)
    }
  },[])

  return <Panel title="Player name" width={1120} height={786} class="name">
    <output class={draft ? '' : 'empty'}><Fit>{draft || 'Use character name'}</Fit></output>
    <p>{hint}</p>
    <div class="keys">
      {rows.flatMap(row => Array.from(row)).map(key => {
        const text = upper ? key.toUpperCase() : key
        return <Button key={key} onClick={() => change(draft+text)}>{text}</Button>
      })}
    </div>
    <div class="edit">
      <Button onClick={() => { setUpper(!upper); setError('') }}>Aa</Button>
      <Button onClick={() => change(draft+' ')}>Space</Button>
      <Button onClick={erase}>Delete</Button>
      <Button onClick={() => change('')}>Clear</Button>
    </div>
    <footer>
      <Button onClick={() => finish(null)}>Cancel</Button>
      <Button class="gold" onClick={() => finish(playerName(draft))}>Done</Button>
    </footer>
  </Panel>
}
