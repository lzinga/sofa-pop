import { Button } from '../../core/menu/parts'
import type { TitleActions } from '../../src/quickGame'
import info from './game.json'
import { Scribble, Splat } from './Doodles'

// The same wobble on the ink, sticker border, shadow and highlighter strokes.
const marker:Record<string,string>={
  S:'M64 11C12-16-20 42 32 50 99 60 49 120 0 90',
  K:'M1 0V102 M65 0 2 52 66 102',
  E:'M67 0H0V100H68 M1 50H46',
  T:'M-6 1 72 0 M34 0 32 102',
  C:'M68 10C-12-39-31 140 67 95',
  H:'M0 0 1 101 M67 0 66 101 M1 52 66 48',
  Y:'M-2 0 35 53 70 0 M35 53 32 103',
  B:'M0 100V0C89-10 74 53 25 49L0 50C95 34 97 111 0 100',
  U:'M0 0 1 68C1 117 65 107 65 70L67 0',
  I:'M0 0V100',
  N:'M0 100V1L68 101V0'
}

const Word=({word,color}:{word:string;color:string})=>{
  const id='sb-'+word
  let x=0
  return <g fill="none" stroke-linejoin="round" stroke-linecap="round">
    <defs><g id={id}>{Array.from(word,(l,i)=>{
      const path=<path key={i} d={marker[l]} transform={`translate(${x} ${[2,-5,1,-3,4,-4,3,-4][i]}) rotate(${[-4,4,1,-2,4,-1,4,2][i]} 32 50)`}/>
      x+=l==='I'?65:word[i+1]==='I'?109:119
      return path
    })}</g></defs>
    <use href={'#'+id} stroke="#fffef1" stroke-width="77" y="9"/>
    <use href={'#'+id} stroke="#151b48" stroke-width="56" y="16"/>
    <use href={'#'+id} stroke="#151b48" stroke-width="53"/>
    <use href={'#'+id} stroke="#ee434f" stroke-width="32" y="10"/>
    <use href={'#'+id} stroke={color} stroke-width="32"/>
  </g>
}

const ExerciseBook=()=><g>
  <defs>
    <pattern id="sb-rule" patternUnits="userSpaceOnUse" width="52" height="52">
      <rect width="52" height="52" fill="#fff5d9"/>
      <path d="M0 1H52M1 0V52" stroke="#6ba6dc" stroke-width="1.8" opacity=".5"/>
    </pattern>
    <pattern id="sb-hatch" patternUnits="userSpaceOnUse" width="12" height="12">
      <path d="M-1 11 12-2 M9 13 13 9" stroke="#111342" stroke-width="4" opacity=".56"/>
    </pattern>
    <pattern id="sb-dot" patternUnits="userSpaceOnUse" width="11" height="11">
      <circle cx="5" cy="5" r="2.5" fill="#112459" opacity=".38"/>
    </pattern>
  </defs>
  <rect width="1600" height="900" fill="#2360db"/>
  <rect width="1600" height="900" fill="url(#sb-dot)"/>
  <g transform="rotate(-3 800 450)">
    <rect x="78" y="-115" width="1412" height="1155" fill="#222451"/>
    <rect x="72" y="-115" width="1413" height="1155" fill="url(#sb-rule)"/>
    <path d="M176-100V1000M183-100V1000" stroke="#ff7164" stroke-width="2"/>
    {Array.from({length:13},(_,i)=><g key={i} transform={'translate(0 '+(i*81-92)+')'}>
      <circle cx="121" r="14" fill="#1a234a"/>
      <path d="M50 16C17-22 65-38 118-2" stroke="#1a234a" stroke-width="22" fill="none" stroke-linecap="round"/>
      <path d="M50 16C17-22 65-38 118-2" stroke="white" stroke-width="9" fill="none" stroke-linecap="round"/>
    </g>)}
  </g>
</g>

const MarginNotes=()=><g stroke-linecap="round" stroke-linejoin="round" stroke-width="6" stroke="#334fbb" fill="none">
  <path d="M863 75Q960-30 1035 89C1096 197 947 183 989 120Q1026 74 1073 151M1065 102 1074 150 1030 136"/>
  <path d="M784 652Q815 549 909 560M889 537 915 562 877 582" stroke-dasharray="12 15"/>
  <path d="M837 696 865 675 857 710 886 720 850 726 839 756 830 725 795 714 825 704 816 677Z"/>
  <path d="M217 533Q241 496 266 535M236 558l6 13m15-19 10 13m-51-12 3 14"/>
  <path fill="#ff7eab" d="M262 650C219 571 133 670 261 710 361 618 261 612 262 650Z"/>
  <path d="M232 688 224 656M242 693 232 662M253 694 249 678" stroke-width="4"/>
  <path d="M775 806Q889 859 905 804C916 768 852 776 865 813Q889 873 1085 835"/>
  <path d="M300 800 276 824M291 779 250 787M310 819 302 841"/>
  <g class="sb-spark" fill="#ffc431" stroke="#182151" stroke-width="8">
    <path d="M927 172Q928 247 986 246Q929 256 915 332Q913 267 866 264Q926 242 927 172Z"/>
    <path transform="translate(95 5)" d="M1367 63 1404 102 1461 85 1438 139 1472 178 1414 173 1380 222 1374 162 1326 142 1375 125Z"/>
  </g>
  <path stroke="#ff476c" stroke-width="10" d="M294 468Q230 452 209 430M286 490 231 497M300 448 257 425M799 483l61-30M812 505l86 1"/>
  {/* A paper plane with its own loop-the-loop. */}
  <g transform="translate(941 430) rotate(25) scale(.76)" stroke="#19204b" fill="#fffdf1">
    <path d="M-65-47 91-73 7 58-8 20-40 40-28-10Z"/>
    <path fill="#8dacf8" d="M-28-10 91-73-8 20-40 40Z"/>
    <path d="M-40 40-23 4 91-73"/>
    <path stroke-width="4" stroke-dasharray="10 15" fill="none" d="M-80 12C-124-26-114-83-81-70S-67-3-147-31"/>
  </g>
</g>

export const Notebook=({play,rules,leave}:TitleActions)=><>
  <svg class="sb-book" viewBox="0 0 1600 900" aria-hidden="true">
    <ExerciseBook/>
    <MarginNotes/>
    <path d="M975 325 1249 160 1109 324 1460 222 1375 418 1564 380 1395 541 1520 623 1413 648 1372 838 1229 716 1020 818 1058 679 927 655 1091 529Z" fill="#ff775e"/>
    <path d="M1040 729 957 807 1146 754 1305 796 1467 679 1325 830Z" fill="url(#sb-hatch)"/>
    <path d="M1071 373 1432 277 1401 420 1554 402 1390 560 1493 586 1150 706Z" fill="url(#sb-dot)"/>
    <g transform="translate(225 101) rotate(-3) skewX(-6) scale(.787 .84)">
      <Word word="SKETCHY" color="#ffcf21"/>
      <g transform="translate(14 166) scale(.93 1)">
        <Word word="BUSINESS" color="#ff8855"/>
      </g>
    </g>
    <g transform="translate(1111 61) rotate(12 170 260) scale(.94)">
      <g class="sb-hop"><Scribble/></g>
    </g>
    <g transform="translate(1270 741) rotate(9) scale(.81)">
      <g class="sb-boing"><Splat/></g>
    </g>
  </svg>
  <div class="sb-grain"/>
  <div class="sb-facts">{info.minPlayers}–{info.maxPlayers} players  •  {info.minutes.join('–')} min</div>
  <Button class="sb-tag sb-play" icon="play" tone="launch" onClick={play}>Play</Button>
  <Button class="sb-tag sb-rules" onClick={rules}>How to play</Button>
  <Button class="sb-tag sb-back" tone="back" onClick={leave}>Back to shelf</Button>
</>
