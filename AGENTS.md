# Sofa Pop developer handoff

This repository is a standalone TypeScript party game. Every screen is JSX and SCSS. The TV owns each room. Phones receive private prompts and send actions. The shelf shows up to eight games per page. Its layout is in `src/menu/shelf.scss`.

## First run

1. Use a current Node.js LTS and run `npm ci`, then `npm start` at the repository root. Keep the server running. Restart it after code changes.
2. Open [practice](http://localhost:3218/practice.html) for one TV and four virtual controllers. Choose **Host a party → game → Play** and select a separate character per panel. Practice uses browser message channels. The first phone to join is the host and has the round buttons. All prompts are visible to the person at the monitor.
3. For actual networking, open [the TV page](http://localhost:3218) and scan the QR using phones on the same Wi-Fi. On a single computer, use separate [phone tabs](http://localhost:3218/phone.html) and the TV room code. **Change game → Pick a game** keeps the room and its phones. **New QR** closes the old room and returns to the shelf. **Home** on the shelf closes the room.
4. To see one screen without playing up to it, open [Screens](http://localhost:3218/screens.html). It shows any moment of a game made from steps with made-up answers, at any table size, beside a working phone. Saved styles appear at once and saved code reloads the same screen. It is not part of the public site.

Planned changes from the first family playtest are in [PLAYTEST.md](PLAYTEST.md). Read the game guide before editing its rules.

| Guide | What to exercise |
| --- | --- |
| [Copycats](games/copycats/README.md) | Four activity types, private alternate prompt, answers before the question, catch and escape |
| [Front Page Faces](games/front-page-faces/README.md) | Photo editor, one-by-one front pages, reworked faces, encore |
| [Noise Complaint](games/noise-complaint/README.md) | Three distinct sounds from eight personal pads, timeout gap filling, automatic story show, a goal per round, encore |
| [Wild Cards](games/wild-cards/README.md) | Two private prompts, paired ballots, the Flip, a shared finale and draft recovery |
| [Sketchy Business](games/sketchy-business/README.md) | Built from reusable steps: draw, write fake titles, pick the real one, reveal |

## Choosing how a game runs

Choose one gameplay entry on LobbyGame. **play** lists reusable steps and leaves the rules to the game. All current games use it. **live** gives phones direct control of something moving on the TV. The game gets a plain element to draw in, and can bring its own graphics library. Live games omit play, rounds and scoring. See [the controller example](tests/fixtures/live.ts) and [the live API](core/live.ts). Load a graphics library with `await import(...)` inside `tv`, because phones load the same file. Use npm run test:live to check input, release and exit. Set SOFA_PEER=1 to exercise local PeerJS.

## Making a game from steps

Run `npm run new-game -- space-chefs "Space Chefs"`. It makes a small game that already plays: everybody writes, then votes. Change its `round.tsx`, `round.scss`, `backdrop.tsx`, `prompts.ts` and `game.json`, then replace the art. `games/sketchy-business/` is a larger example. A game needs `game.json`, `game.ts`, `scenes.ts`, `round.ts` or `round.tsx`, `art/cover.png`, and a portrait and join sound per character. Its `roster.ts` draws both when you run `npx tsx tools/rosters.ts <id>`. `npm run check` reports what is missing.

`round.tsx` exports `defineRound({steps, deal})`. Read [the contract](core/steps/step.ts) first.

- `steps` names every step the game uses, because phones look up their controls by that name.
- `deal` runs on the TV for each round. It places steps in `play` with `step.ask(prompt, options)` and returns `score` and `result`. Keep secrets in its variables. Only the prompt of a seat ever reaches that phone, so never put the answer in a prompt.
- Read answers with `round.answers(placed)`. Somebody who ran out of time has none, and every rule must cope with that.
- `who` limits a step to some seats. `show` and `reveal` draw the TV. `check` refuses an answer for a reason the phone must not know in advance.
- `cards` deals the answers to an earlier step on the TV before the phones open, as Copycats does before its vote. `aside` is the line beside the count, and `aloud` a recorded question.
- `pace` sets the seconds of `show`, `done` and `reveal` for a step that comes many times in a row. `announce` names the spoken line as its vote opens. `suspense` in the round holds the points back for a moment. `games/wild-cards/round.tsx` uses all three.
- `favourite(written, vote, question, options)` in `core/steps/favourite.ts` is the usual vote for the best answer: ballot, points, ties, tallies and the winner line. It returns `vote` for `play` and `rules` to spread. See `games/noise-complaint/round.ts`.
- **Voters never learn whose card they vote for.** `favourite` calls the cards `cards.anonymous` and a number, such as "Story 2", on the TV and on phones. Names and characters come with the result. A step that draws cards must not give them away either: `ahead` is true in its `card` until the votes are in, and `position` is the number to show. Only a vote for a player, as in Copycats, shows names.
- A `card` that returns an `Act` performs. The TV gives each card the stage before the vote, and `encore:true` brings the winner back. `loud` keeps the announcer quiet meanwhile and `bare` leaves out the line above the stage. See `games/noise-complaint/story.tsx` and `games/front-page-faces/face.tsx`.
- `credits` in `defineRound` adds pages after the final scores. `defineCredits({keep, pages})` keeps something from every round and draws the pages in JSX. The TV drops what was kept when the credits are over. See `games/front-page-faces/credits.tsx`.
- Deal prompts with `unseen(name, cards)` from `core/unseen.ts`. The TV remembers them, so nothing repeats until every card has been used, even on another evening. Start the name with the id of the game.
- `cleanup` in `defineRound` runs on the TV and phones when a match or room ends. Drop photos and other private things there.
- `sent` on a step draws what lands on a player's card once their answer is in, instead of "Sent". See `games/noise-complaint/story.tsx`.
- `pass` skips a step nobody needs once the TV has shown its part, and says why.
- `hidden` names a seat with a secret role. The TV stages the unmasking first, with the `caught` and `escaped` sounds and styles of the game. If that player is gone before answering, the round is dealt again. See `games/copycats/round.ts`.
- To change one part of a step, copy it: `{...textStep({seconds:20,limit:12}), valid: ...}`.

### Screens in JSX

Write screens as JSX with the helpers in `core/view.tsx`. Files with JSX end in `.tsx`. It is [Preact](https://preactjs.com), so use `class` and import hooks from `preact/hooks`.

- `show:view(round=><>...</>)` and `reveal:view(...)` draw the TV stage of a step.
- `phone:screen(({prompt,submit,draft})=>...)` draws a phone. Hooks such as `useState` work in it.
- With `resume:true` the phone gets its own draft back as `saved` after a reload. `partial` allows drafts with gaps, and `timeout(prompt,draft)` fills them. See `games/wild-cards/cards.tsx`.
- `card:card(answer=>...)` draws one answer on the TV.
- `<Ask {...prompt}/>` is the question on a phone. `<Answer round={r} to={step} seat={n}/>` is anybody's earlier answer.
- Plain DOM functions still work, and suit canvases such as the drawing pad.

### Title screen and lobby

`scenes.ts` exports `tv=gamePages(game,{colors,sound})` from `src/quickGame.tsx`. That is a complete title screen and lobby.

- `title:{files,view}` replaces the title screen. Copycats and Wild Cards put their buttons on an illustration.
- `lobby` changes parts of the lobby: `decor` behind it, `poses` for reactions, `picker` for the heading of the character picker. Copycats uses all three.
- `menu.scss` styles both for this game only. Rename `scenes.ts` to `scenes.tsx` to write JSX in it.
- Pages for every game are in `src/menu/`, and the parts they share in `core/menu/`. Use `<Button>`, `<Panel>` and `<Portrait>` from `core/menu/parts.tsx`. `menu.go(page)` changes the page and `menu.open(title, content)` opens a panel over it.
- `core/remote.ts` moves the focus for keyboard, TV remote and gamepad between any buttons on screen. A new page needs no code for it.
- Save art as PNG and load it as `.webp`. The build converts every picture, which makes it a fraction of the size.
- 1rem is a hundred-and-sixtieth of the width of the TV picture, so a full page is 160rem by 90rem.

### Backdrops

`backdrop.tsx` exports `Backdrop`, the moving scene behind the title screen, lobby and rounds of a game. `backdrop.scss` styles it. A game without one keeps the plain rays and the background in its `round.scss`. An illustrated title screen covers it.

- Sizes are in `cqw` and `cqh`, a hundredth of the width and height of the scene. Every element is `position:absolute`.
- It stays while the screens in front of it change, so animations never restart. `@include phase(result)` and `step(vote)` work in it, with `title` and `lobby` as extra phases. Calm it down in `step`, when people read.
- Put animations in `@include motion`, and place everything so the still picture looks finished too. Animate `transform`, `translate`, `rotate` and `opacity`, which are cheap on a TV.
- It is the same for everybody and must never hint at a secret. Avoid bright flashes more than once a second.
- The build refuses a class name that the menus use as well.

### Styles in SCSS

`round.scss` styles the rounds on the TV, `menu.scss` its title screen and lobby, and `phone.scss` the phones. **Never write the name of the game.** `tools/styles.ts` limits every rule to it.

- Properties outside any rule style the whole screen of the game. `&.dense` is that screen at a large table.
- `src/kit.scss` gives every sheet `$ink`, `$cream` and `@include phase(vote, result)`, `step(pick)`, `motion` for animations and `page` for the background of a phone.
- An optional `theme.scss` holds colors and mixins that the TV and phone sheets of one game share.
- Split a long sheet into files in `round/` or `phone/`. They need no list. The main sheet comes first, then the parts by name.
- Animation names are shared by all games, so start them with the game. The build refuses duplicates.
- Copycats, Noise Complaint and Front Page Faces show a long sheet split into parts.

### Steps

`core/steps/` has text, choice, drawing, vote (for a player) and ballot (for one of several anonymous answers). Put a new step there if it names no game, imports nothing from `games/` or `src/`, and passes `tests/steps.test.ts`. Otherwise keep it in the game's folder. `tests/play.test.ts` plays every such game at its smallest and largest size, including silence and a lost phone. If it cannot guess an answer for a new step, give the step a `sample`. `core/sample.ts` does the guessing.

## Adding and removing things

| To add or remove | Do this |
| --- | --- |
| A game | `npm run new-game`, or delete its folder in `games/` and the tests that name it |
| An extra for every game, such as vibration | Add or delete one file in `src/extras/` |
| A moving background | `backdrop.tsx` and `backdrop.scss` in the folder of the game |
| A step | Add a file to `core/steps/`, or keep it in the folder of the game |
| Colors and style helpers | `theme.scss` for one game, `src/kit.scss` for all |

`npm run register` finds games and extras. Start, check and build run it for you. The build does not check the tests, so also run `npm run check`.

An extra exports `extra:Extra` from [core/extras.ts](core/extras.ts). `src/extras/vibration.ts` is a complete example.

- `phone(moment,context)` hears `join`, `question`, `hurry`, `sent`, `refused`, `result` and `win`.
- `tv(moment,context)` hears the moments that have a sound, such as `reveal`, `win` and `final`. Add elements to `root` with `position:absolute`, respect `motion`, and return a function that clears up.
- Phones load extras too, so keep Tone out. Never let a moment hint at a secret role.
- A game leaves one out with `"extras":{"vibration":false}` in `game.json`, or changes it with `"extras":{"vibration":{"win":[300],"sent":false}}`.
- `label` gives players a switch on their phone in the lobby. `available` hides it where it cannot work. Phones made by Apple cannot vibrate from a web page.

## How a round runs

Rules (once per lobby visit), brief, the steps of the game, result, and final scores after the configured number of rounds. `core/RoundScreen.ts` holds what every match shares. `core/StepShow.ts` draws the steps. Timings are in `pace` in each file. While a round is `held`, only the TV has something to show and phones say "Look at the TV!". The main button always acts at once and a countdown presses it by itself, except in the rules. StepRound owns deadlines, pauses, extensions and automatic answers. The host can add 15 seconds repeatedly. Phones open during subsequent briefs and the clock starts after the brief.

- **Instructions belong on the TV.** Phones show the countdown, question and input, plus buttons, accessible labels, short errors and a short sent state. Put how-to text in `brief`, `recap` and the `coach` of a step. `recap` replaces the first brief when the rules were just read, so it only says what the rules do not.
- Style #countdown in the game’s TV styles. The TV supplies the time text, --time (percentage left), .urgent and [data-paused]. For custom artwork that needs code, add renderTimer(root, {seconds, duration, paused}) to the game’s defineRound. Use the TV clock without starting another timer.
- `core/Session.ts` owns the one room of the TV. `visit()` brings a game to it, `rest()` leaves the phones waiting on the shelf, and Home closes it. It also asks before the page closes and keeps the screen awake.
- The longest-seated phone that is online is the host, also in the next game. `core/net/room.ts` hands the role over after ten seconds offline. `src/hostBar.ts` mirrors the TV controls, which are tucked into the top-left menu during rounds. Ending the room, choosing another game and freeing seats stay on the TV.
- `core/Absence.ts` decides who is missing and when "Go without ..." appears. Nobody is skipped automatically. The TV waits only for phones it needs right now. A match may start while a phone in the lobby is offline, as long as enough others are online.
- Sound Studio discovers optional `audio/cues.ts` exports named `buttons` and `effects`. Pass the same sounds to `gamePages`. For timed steps, `clockSounds` in `src/audio/clock.ts` supplies five replaceable cues. Override `tick`, `hurry`, `doubleTick`, `timeout` or `extended` with notes, a sample or `false`. Keep the timer and private submissions silent on phones.
- `core/Announcer.ts` picks spoken lines from each game’s `audio/announcer.json` and the shared `src/audio/announcer.json`. Put each MP3 in its corresponding `audio/ui/` folder. Use `script` for a recording’s transcript and `seconds` for its measured duration. The optional `text` field requests browser speech. Only the TV plays these lines. It preloads `<id>-countdown-10` and `<id>-countdown-5` when a timed game starts, with local English speech as a fallback for missed loads.

## Where to work

- Put each game's labels, entry and draft validation, scoring exceptions, and presentation in its folder. `favourite` gives one point per vote plus a winner bonus, and nothing without votes. Another `score` can replace it. Customize game styles in its phone and round sheets.
- Keep the engine reusable. Shared TV flow lives in `core/menu/Lobby.tsx`, `core/Guide.ts`, `core/BaseRound.ts` and `core/RoundScreen.ts`. `core/StepRound.ts` runs the steps. The phone shell lives in `src/phone.ts` and `src/phoneRound.ts`.
- Keep game rules, prompts, character art and sounds inside each game folder. Read `game.json`, `game.ts`, `scenes.ts` and `round.ts` together. All games share `src/quickGame.tsx`. Use stable character IDs. Change individual sprites and let the build pack the sheets.
- Run `npm run register` after game registration changes. It writes `src/catalog.ts`, `src/scenes.ts`, `src/tracks.ts`, `src/recordings.ts`, `src/backdrops.ts` and `src/extras.ts`. Keep Tone out of phone imports.
- All games' styles share one sheet per screen. SCSS is scoped by the build.
- Add a line to `CREDITS.txt` for every recording. Use only CC0, public domain or CC BY sources.
- Keep private actions scoped to each seat. Validate on the TV, preserve accepted answers through reconnects and never show numeric network addresses in the UI or QR links. Use synthetic fixtures for tests. Keep personal media, local paths, logs and secrets out of Git.

## Verification and deployment

Run `npm run check`, `npm run build` and `npm run test:rules`. Install Chromium with `npx playwright install chromium` or set `SOFA_CHROMIUM` to a local executable. Run `npm run test:practice` for one round, `npm run test:family` for the original three games, `npm run test:wild` for Wild Cards (set `SOFA_PEER=1` to include a networked reload), `npm run test:sketchy` for a round of Sketchy Business (set `SOFA_PLAYERS=8` for a full table), `npm run test:ten` for TV layouts up to ten players, including every game made from steps, `npm run test:screens` for the Screens page and every screen it can open, `npm run test:shelf` for the shelf with keys, mouse, touch and gamepad, `npm run test:evening` for one room across several games, `npm run test:relay` for phones without a direct connection, `npm run test:missing` for lost phones, `npm run test:drafts` for unsent work and `npm run test:editor` for the photo editor. `SOFA_GPU=1` makes them much faster on a computer with a graphics chip. `SOFA_GAME=<id>` runs one game in the family, ten-player, missing-player and Screens suites. `SOFA_PREVIEW=<folder>` saves screenshots. Use `npm run test:browser` for ten PeerJS seats and `npm run test:hosted` for simulated static hosting, with phones that drop out or cannot connect. Browser simulation does not establish physical Wi-Fi discovery, phone camera behavior or public signaling availability.

For static hosting, publish only the contents of `dist/` on HTTPS. Keep its license files. See the [README](README.md) for all test commands and controls.
