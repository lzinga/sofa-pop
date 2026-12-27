import { render, type FunctionComponent } from 'preact'
import type { LobbyGame } from './game'
import { preferences } from './preferences'

let all:Record<string,FunctionComponent> = {}
/** Called once when a page starts, with the list that tools/register.ts writes. */
export const useBackdrops = (scenes:Record<string,FunctionComponent>) => { all = scenes }

/** The living scene of a game, from its backdrop.tsx and backdrop.scss. A game without one keeps its plain background. */
export function Backdrop({game,phase}:{game:LobbyGame; phase:'title'|'lobby'}) {
  const Scene = all[game.id]
  return Scene ? <div class={preferences.motion ? 'backdrop motion' : 'backdrop'} data-game={game.id} data-phase={phase} aria-hidden="true"><Scene/></div> : null
}

/**
 * The same scene behind a round. It stays while the screens in front of it change, and hears about them:
 * it has the data-phase, data-step and data-variant of the round. Returns a function that takes it away.
 */
export function stageBackdrop(game:LobbyGame,root:HTMLElement) {
  const Scene = all[game.id]
  if (!Scene) return () => {}
  const box = document.createElement('div')
  box.dataset.game = game.id
  box.setAttribute('aria-hidden','true')
  const follow = () => {
    box.className = root.classList.contains('motion') ? 'backdrop behind motion' : 'backdrop behind'
    for (const name of ['phase','step','variant']) {
      const value = root.dataset[name]
      if (value === undefined) delete box.dataset[name]
      else box.dataset[name] = value
    }
  }
  follow()
  const watch = new MutationObserver(follow)
  watch.observe(root,{attributes:true,attributeFilter:['class','data-phase','data-step','data-variant']})
  root.dataset.backdrop = ''
  root.after(box)
  render(<Scene/>,box)
  return () => { watch.disconnect(); render(null,box); box.remove() }
}
