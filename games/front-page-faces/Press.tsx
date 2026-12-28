import { Button } from '../../core/menu/parts'
import type { TitleActions } from '../../src/quickGame'
import { game } from './game'

const portrait='games/front-page-faces/art/cover.webp'
export const press={files:[portrait],view:({play,rules,leave}:TitleActions)=><div class="pressDesk">
  <div class="pressStack" aria-hidden="true">
    <div class="pressMast">The Daily Pop</div>
    <div class="pressDate">★ CITY EDITION ★<span>THE FAMILY PAPER</span>25¢</div>
    <div class="pressScoop">WHO DID THIS?</div>
    <img src={portrait} alt=""/>
    <div class="pressColumns"/>
    <div class="pressSticker">EXTRA!</div>
    <svg class="pressClip" viewBox="0 0 90 200">
      <path d="M25 75V39C25 5 72 6 72 39V153C72 197 10 197 10 153V64C10 34 50 34 50 64V145" stroke="#29182d" stroke-width="16" fill="none"/>
      <path d="M25 75V39C25 5 72 6 72 39V153C72 197 10 197 10 153V64C10 34 50 34 50 64V145" stroke="#ffce34" stroke-width="8" fill="none"/>
    </svg>
  </div>
  <svg class="pressCamera" aria-hidden="true" viewBox="0 0 340 275" stroke="#211429" stroke-width="9" stroke-linejoin="round">
    <path d="M78 190Q-75 193 15 61Q36 24 64 72" fill="none" stroke-width="16"/>
    <rect x="64" y="57" width="54" height="38" rx="11" fill="#fa405d"/>
    <path fill="#e2e2d9" d="M50 245V87H130L154 38H232L252 87H305V245Z"/>
    <path fill="#473853" d="M50 133H305V219H50Z"/>
    <rect x="170" y="57" width="46" height="21" fill="#7fc1c4"/>
    <circle cx="193" cy="172" r="82" fill="#ffca32"/>
    <circle cx="193" cy="172" r="63" fill="#50436b"/>
    <circle cx="193" cy="172" r="42" fill="#22162d"/>
    <circle cx="210" cy="153" r="14" fill="white" stroke="none"/>
    <path class="pressFlash" fill="#fff7b5" stroke="none" d="M100 75L156 68L120 16L178 49L190 0L208 50L272 11L232 67L304 84L229 89L265 135L205 104L180 145L176 98L123 115L155 84Z"/>
  </svg>
  <div class="pressName"><div>FRONT PAGE</div><b>FACES</b></div>
  <div class="pressKeys">
    <Button class="printPlay" icon="play" tone="launch" onClick={play}>Play</Button>
    <Button onClick={rules}>How to play</Button>
    <Button tone="back" onClick={leave}>Back to shelf</Button>
  </div>
  <div class="pressInfo">{game.minPlayers}–{game.maxPlayers} players　★　{game.minutes.join('–')} min</div>
</div>}
