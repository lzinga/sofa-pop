// Two of the doodlers caught escaping from their own sketch.
const pen='#19204b', paper='#fffdf1'

const Shoe=()=><g stroke-width="8">
  <path fill="#ff534b" d="M-14-25Q-13-43 15-37L41-32Q50-30 45-13L43 22Q14 32-58 30C-98 27-101-13-65-15Q-48-17-24-7Z"/>
  <path fill={paper} d="M-50-14C-89-24-104 9-76 25L-32 25Q-32-3-50-14Z"/>
  <path fill={paper} d="M-85 12Q-60 20 45 13L46 31Q-52 42-86 30Z"/>
  <path fill="none" stroke={paper} stroke-width="6" d="M-12-12-2-1M-2-22 8-11"/>
  <circle fill={paper} stroke-width="4" cx="25" cy="-5" r="9"/>
</g>

const Eyes=()=><g class="sb-blink">
  <path fill={paper} d="M85 266C79 206 144 202 166 250 188 175 265 188 256 272 249 346 191 351 168 320 122 358 82 320 85 266Z"/>
  <path d="M166 250Q178 284 168 320" fill="none" stroke-width="7"/>
  {[122,205].map((x,i)=><g key={x} transform={'translate('+x+' '+(286-7*i)+')'} stroke="none">
    <ellipse rx="21" ry="33" fill={pen}/><circle r="8" cx="-7" cy="-12" fill="white"/>
  </g>)}
</g>

export const Scribble=()=><g stroke={pen} stroke-linecap="round" stroke-linejoin="round" stroke-width="10" fill={pen}>
  <g class="sb-stride">
    <path fill="none" stroke-width="19" d="M142 489Q60 538 77 584 M221 480Q285 578 383 473"/>
    <g transform="translate(75 586) rotate(-12)"><Shoe/></g>
    <g transform="translate(408 456) rotate(-62) scale(-1 1)"><Shoe/></g>
  </g>
  <path fill="none" stroke-width="21" d="M115 303Q-31 243-27 136"/>
  <g transform="translate(-40 119) rotate(-15)" fill={paper} stroke-width="8">
    <path d="M-31 35Q-51 20-53-23C-53-43-34-53-24-28L-30-74C-29-98-6-95-2-78L7-42 19-82C28-105 51-90 45-70L34-23C68-44 74-9 55 7Q37 24 32 38Z"/>
    <path d="M-28-22C-25-54 6-41 5-25Q26-42 45-19C56-4 36 1 22-3Q4 4 13 20M5-25Q-1 8-22-2" fill="none" stroke-width="6"/>
    <rect x="-38" y="28" width="77" height="22" rx="10" transform="rotate(-5)"/>
  </g>
  {/* Pink rubber, steel collar and the facets of the pencil. */}
  <path fill="#ff819f" d="M62 421 322 418 321 477Q318 510 286 511L97 513Q62 514 62 480Z"/>
  <path fill="#ec4781" d="M274 447 317 445 316 483Q310 506 286 506L256 506Q278 486 274 447" stroke="none"/>
  <path fill="#ffcd25" d="M61 163 198-9 320 159 323 417 63 428Z"/>
  <path stroke="none" fill="#ff9134" d="M269 181 315 155 317 421 263 420Z"/>
  <path stroke="none" fill="#ffed75" d="M67 166 105 175 102 421 68 421Z"/>
  <path fill="#ffe0af" d="M61 163 198-9 320 159Q289 135 264 171 221 131 188 172 147 134 108 175 85 149 61 163Z"/>
  <path fill="#f2af75" stroke="none" d="M217 29 305 148Q286 135 266 163Z"/>
  <path d="M155 46 198-9 237 45Q197 36 155 46Z"/>
  <path fill="none" stroke-width="4" stroke="#b87756" d="m157 85-27 44m76-56 7 41m-58 8 13-31m75 11 15 32m-55-34-2 24"/>
  <path fill="#a5cae5" d="M61 416 321 411Q338 412 329 457L61 462Q45 458 52 427Z"/>
  <path d="M68 432 313 427M78 448 312 443" stroke-width="4"/>
  <path d="M108 420 108 456M125 421 124 455" stroke="white" stroke-width="8"/>
  <Eyes/>
  <path fill="none" stroke-width="12" d="M79 215Q91 190 127 196M221 184Q258 172 277 198"/>
  <path fill="#ff7148" stroke="none" d="M77 322q22-5 25 12t-28 15ZM261 303q27-7 32 9t-29 21q-21-9-3-30"/>
  <path d="M115 349Q175 367 253 318C246 408 147 419 115 349Z"/>
  <path d="M185 386Q207 354 227 369Q213 387 185 386" fill="#ff6380" stroke="none"/>
  <path d="M116 350Q175 369 252 319L245 341Q167 383 126 361Z" fill={paper} stroke-width="4"/>
  <path d="M238 316q13-8 23 9m-151 31q-4-10 9-14" fill="none" stroke-width="6"/>
  <path fill="none" stroke-width="21" d="M318 275Q421 151 435 247"/>
  <g transform="translate(434 279) rotate(8)" fill={paper} stroke-width="8">
    <path d="M-33-21Q-65-9-53 16T-19 38C-9 60 16 47 14 35Q39 50 42 21 67 12 39-19Z"/>
    <path d="M-43 5Q-34-14-9-2T-35 16M15 37 18 14M42 21 40 4" fill="none" stroke-width="6"/>
    <rect x="-42" y="-40" width="81" height="24" rx="12"/>
  </g>
</g>

export const Splat=()=><g stroke={pen} stroke-linecap="round" stroke-linejoin="round" stroke-width="9">
  <path fill="#39dfa5" d="M-98-53C-177-104-120-166-69-108Q-26-62-35-121C-42-208 62-169 28-108Q7-60 64-108C127-159 146-84 107-68Q59-44 122-41C197-39 161 34 117 15Q90 4 105 43C139 108 80 141 54 84Q24 45 32 108C42 172-39 173-26 97Q-21 67-48 79C-107 121-149 62-103 35Q-67 7-116 14C-193 22-186-54-124-38Q-72-25-98-53Z"/>
  <path d="M-72-88Q-116-136-123-113M2-143Q11-138 5-121M-143-21l12 1" fill="none" stroke="#bfffba" stroke-width="9"/>
  <g class="sb-blink">
    <path fill={paper} d="M-73-31C-71-87-9-75-3-42 7-99 76-79 74-26 70 24 16 21 0-5-24 22-74 21-73-31Z"/>
    <path fill="none" d="M-3-42Q-6-21 0-5"/>
    <ellipse fill={pen} cx="-22" cy="-39" rx="8" ry="13"/>
    <ellipse fill={pen} cx="48" cy="-43" rx="8" ry="14"/>
  </g>
  <path d="M-47 18Q-15 35 53 9 2 105-47 18Z" fill={paper} stroke-width="7"/>
  <path d="M0 25 3 53M27 19 24 48M-23 27-19 45" stroke-width="4"/>
</g>
