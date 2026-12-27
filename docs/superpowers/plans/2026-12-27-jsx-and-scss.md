# JSX screens and SCSS styles

**Status:** in progress. Tasks 1 to 4 are done.

**Goal:** a game's screens read like HTML, and its styles never mention the game's name.

**How:** small wrappers turn Preact JSX into the `phone`, `card`, `show` and `reveal` functions the engine already calls. The build compiles SCSS and adds the game's scope itself.

## What the trial showed

- Sketchy Business's title stage and the Copycats snack picker were rewritten in JSX in a scratch copy. Type check, build, 128 rule tests, the ten-player suites for both games, the Copycats family suite and the Sketchy Business suite passed.
- `phone.js` grew from 88.2 to 93.9 KB compressed. A one-button page is 5.5 KB with Preact and 68.9 KB with React.
- With the scope removed and added back by Sass, every rule in the eight sheets of every game but Wild Cards came through with the same values. The scope is stronger where a sheet used `:where`. Wild Cards has 15 unscoped rules to fix by hand.
- The game's name is written 330 times in today's sheets. Removing it makes them about a quarter shorter.
- A misspelled SCSS variable stops the build with the right file and line. Plain CSS ignores the mistake.

## Constraints

- Current games look and play the same. Rules, scoring and network messages do not change.
- Phones never load Phaser, Tone or Sass. Sass runs only in the build.
- Preact's MIT license is published with the site.
- `core/` names no game.
- Plain DOM steps and `.css` sheets keep working, so games move one at a time.
- The drawing pad and the photo editor stay as they are. JSX may wrap them.

## Design

### JSX: `core/view.tsx`

```ts
view(draw: (round: StepRound) => ComponentChildren)   // for show and reveal
card(draw: (answer: Answer) => ComponentChildren)     // for StepSpec.card
screen(Draw: (io: {prompt, submit, draft}) => ComponentChildren)  // for StepSpec.phone
```

Phone wrappers return a cleanup that unmounts the screen. Shared pieces: `<Ask>` (note and question) and `<Answer round of seat>` (any step's own card). Add others when a second game needs them.

### Styles: `tools/styles.ts`

`styles(root, sheet, ids)` compiles each game's `round.scss` inside `#partyRound[data-game=<id>]` and `phone.scss` inside `#round[data-game=<id>]`.

```scss
$pink: #ff377b;
background: $pink;                      // the game's whole screen
.titles { li { color: $ink } }
@include phase(vote, result) { gap: 1vh }
@include step(pick) { h1 { font-size: 5vh } }
@include motion { .card { animation: pop .3s } }
@include page { background: $cream }    // phone background around the panel
```

- `src/kit.scss` supplies `$ink`, `$cream` and these mixins to every sheet without an import.
- `theme.scss` holds colors and mixins that one game shares between its TV, its phones and every part of a split sheet. It is optional.
- A long sheet can be split. Every file in `round/` belongs to the TV and every file in `phone/` to the phones, with no list to keep up to date:

```text
games/copycats/
  theme.scss             colors and mixins for all of the below
  round.scss             the whole TV screen
  round/cards.scss
  round/unmasking.scss
  phone.scss
```

  The main sheet comes first, then the parts by name. Each part is limited to the game by itself, and errors name the part.
- `@keyframes` names stay global. The build refuses a name that two games share.
- A game with both `round.css` and `round.scss` (or `round/`) fails the build.

### Screens: `/screens.html`

Pick a game, a table size, a moment of the match and a phone. It plays a real match up to that moment with made-up answers from `core/sample.ts`, shows the TV and one phone side by side, and lets that phone answer. It is served by `npm start` only, never exported to the public site or shown to other devices. Saving styles replaces them in place. Saving code rebuilds and reloads the page at the same moment. Mistakes appear on the page. Rooms that are playing are never reloaded.

## Tasks

1. **SCSS build.** Add `sass` (dev), `tools/styles.ts` and `src/kit.scss`. Move the Sketchy Business sheets.
   Test `tests/styles.test.ts`: scope added, `page` escapes it, keyframes stay global, an unknown variable reports file and line, a shared keyframe name fails.
2. **JSX.** Add `preact`, the `tsconfig.json` settings, `core/view.tsx` and the license copy. Move the Sketchy Business stages and the Copycats pantry.
   Test: step tests pass unchanged, a screen unmounts when the step ends, an unsent snack pick survives a reload. Compare phone and TV screenshots with today's.
3. **New games.** `npm run new-game` writes `round.tsx`, `round.scss` and `phone.scss`. Update `AGENTS.md` and `README.md`.
   Test: a generated game builds and plays.
4. **Screens page.** As above.
   Test: every step of every step-based game opens at its smallest and largest table without an error, an SCSS save shows without a reload, and the export has no Screens page.
5. **Copycats sheets** to SCSS, split into parts, compared by screenshot.
6. **Remaining games.** Wild Cards, Noise Complaint and Front Page Faces move to steps, JSX and SCSS together, one at a time. The owner plays each before the next starts.

Each task ends with `npm run build`, `npm run test:rules` and the browser suites of the games it touched.

## Watch for

- **`:where` scopes.** 142 rules use them to stay weak. Stronger scopes can change which rule wins, so compare screenshots of each moved game at 3 and 10 players, on phones 320 and 390 pixels wide.
- **Typing while a screen updates.** Text and the cursor must stay put.
- **Double taps.** One tap on Send makes one answer.
- **Class names.** They are not checked against the stylesheet. The Screens page is how a typo gets noticed.

## Not chosen

- **React:** a much larger phone download for no benefit here.
- **HTML template files:** need their own syntax for lists and conditions, and mistakes are not type checked.
- **CSS Modules:** also solve the naming, but every class becomes `styles.name`, and the engine's shared class names need exceptions.
- **Tailwind:** replaces stylesheets with long class lists. Phase-based staging and animations would still need CSS.
- **Plain nested CSS:** no new package, but no checked variables or mixins, and animations must be pulled out of the scope by hand.
