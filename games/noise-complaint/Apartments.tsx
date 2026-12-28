import { Button } from '../../core/menu/parts'
import type { TitleActions } from '../../src/quickGame'
import { game } from './game'

const Speaker=({x}:{x:number})=><g transform={'translate('+x+' 173)'}>
  <rect width="141" height="240" rx="14" fill="#412756"/>
  <rect x="12" y="12" width="117" height="216" rx="8" fill="#231533"/>
  {[50,148].map((y,i)=><g transform={'translate(70 '+y+')'}>
    <circle r={i?54:30} fill="#ee5295"/>
    <circle class="woofer" r={i?39:19} fill="#76488c"/>
    <circle r={i?18:8} fill="#ffc946"/>
  </g>)}
</g>

const Block=()=> <svg class="soundBlock" viewBox="0 0 800 900" stroke="#1b1034" stroke-width="8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
  <defs>
    <linearGradient id="loft" x2="0" y2="1"><stop stop-color="#762692"/><stop offset="1" stop-color="#ff7062"/></linearGradient>
    <linearGradient id="den" x2="0" y2="1"><stop stop-color="#17467a"/><stop offset="1" stop-color="#35c9c7"/></linearGradient>
    <pattern id="bricks" width="90" height="48" patternUnits="userSpaceOnUse">
      <path d="M0 0H90V48H0Z" fill="#4d3068" stroke="none"/>
      <path d="M0 0H90M0 24H90M45 0V24M0 24V48" stroke="#281740" stroke-width="5"/>
    </pattern>
  </defs>
  <path d="M56 955V39H752V955Z" fill="url(#bricks)"/>
  <path d="M27 22H779V59H27Z" fill="#7e527f"/>
  <path d="M99 91H706V418H99Z" fill="url(#loft)"/>
  <path d="M99 483H706V834H99Z" fill="url(#den)"/>
  <path d="M104 102Q392 205 703 102" fill="none"/>
  {[146,221,306,400,494,579,654].map((x,i)=><circle cx={x} cy={[121,140,154,160,154,140,121][i]} r="12" fill={['#ffed75','#6effd2','#ff597a'][i%3]} stroke-width="4"/>)}
  <Speaker x={107}/><Speaker x={557}/>
  <g class="bounceDJ">
    <path d="M311 356Q242 316 253 241Q230 242 221 217Q214 197 238 202Q218 171 239 169L265 191Q264 163 284 179Q309 204 286 234L321 263" fill="#ff8d32"/>
    <path fill="#ff932e" d="M307 391L288 362L282 284L259 290L285 248Q282 167 346 143L325 115L384 131L398 102L426 129L467 113L455 147Q524 164 518 245L547 286L518 278L528 335L510 330L507 405Z"/>
    <path d="M279 223C280 37 525 37 530 223" stroke-width="31" fill="none"/>
    <path d="M279 223C280 37 525 37 530 223" stroke-width="14" stroke="#c681ff" fill="none"/>
    {[260,502].map(x=><rect x={x} y="196" rx="18" width="51" height="99" fill="#bc5aff"/>)}
    <path d="M329 238Q352 203 376 238M430 238Q453 203 477 238" fill="none" stroke-width="13"/>
    <path d="M351 262Q398 279 455 257Q437 356 382 317Z" fill="#381436"/>
    <path d="M387 307Q408 287 432 301Q419 332 387 307" stroke="none" fill="#ff6784"/>
    <path d="M487 344Q455 298 490 299Q551 319 551 373H494" fill="#fd792e"/>
  </g>
  <rect x="243" y="350" width="316" height="64" rx="10" fill="#493565"/>
  {[297,496].map(x=><ellipse cx={x} cy="351" rx="53" ry="10" fill="#6eeddd"/>)}
  {Array.from({length:5},(_,i)=><path d={'M'+(363+18*i)+' 372v17'} stroke="#f3cc57"/>)}
  <path d="M70 419H738V452H70ZM70 831H738V864H70Z" fill="#886098"/>
  <path d="M106 583L265 505M106 648L338 509M489 816L695 687" stroke="#67d8ee" opacity=".17" stroke-width="27"/>
  <path d="M100 826V732Q105 673 164 677H501Q546 679 555 738V826Z" fill="#6153bb"/>
  <path d="M117 763Q107 701 163 709Q201 665 286 717L306 810H141Z" fill="#fff1d9"/>
  <g class="grump">
    <path fill="#8ed977" d="M226 806Q196 715 240 651Q300 571 402 627Q448 647 451 718Q492 716 512 657L550 665Q539 801 442 814Z"/>
    <path d="M231 653Q177 554 336 568Q410 575 434 643Z" fill="#fd7192"/>
    <path d="M228 654Q310 596 431 636L441 666Q307 633 228 685Z" fill="#ffd4b0"/>
    <circle cx="223" cy="581" r="23" fill="#fff4ac"/>
    <g fill="#fff7d8">
      <path d="M259 685L334 707Q279 773 259 685ZM344 707L413 673Q412 754 344 707Z"/>
    </g>
    <path d="M290 698L291 709M380 695L381 706M306 758Q340 733 366 754" fill="none" stroke-width="13"/>
    <g class="broom">
      <path d="M486 804L557 544" stroke-width="25"/>
      <path d="M486 804L557 544" stroke="#efac57" stroke-width="10"/>
      <path d="M491 680Q487 655 510 650L538 659Q560 679 530 702Z" fill="#8ed977"/>
      <path d="M509 550L528 500L620 517L613 573Z" fill="#ffd457"/>
      <path d="M541 534L548 506M568 538L574 512M595 540L600 519" stroke-width="5"/>
    </g>
  </g>
  <path d="M118 831V798Q232 754 402 798T663 786V831Z" fill="#a98ae6"/>
  <g class="knockLines" stroke="#ffe35a" stroke-width="10"><path d="M497 516L463 498M492 547L456 554M639 542L673 517M639 565L677 577"/></g>
  <g class="noiseNotes" stroke="#fff189" stroke-width="11"><path d="M29 292L7 258L40 261L24 222M762 236L791 202L757 204L771 164" fill="none"/></g>
</svg>

export const apartments={files:[],view:({play,rules,leave}:TitleActions)=><div class="afterDark">
  <div class="skyline" aria-hidden="true">{Array.from({length:12},(_,i)=><i style={{height:12+(i*23)%27+'rem'}}/>)}</div>
  <Block/>
  <div class="noiseSign"><b>NOISE</b><div>COMPLAINT</div></div>
  <div class="doorKeys">
    <Button class="buzz" icon="play" tone="launch" onClick={play}>Play</Button>
    <Button onClick={rules}>How to play</Button>
    <Button tone="back" onClick={leave}>Back to shelf</Button>
  </div>
  <div class="noiseInfo">{game.minPlayers}–{game.maxPlayers} players　•　{game.minutes.join('–')} min</div>
</div>}
