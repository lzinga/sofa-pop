# Sofa Pop!

**[Play on the big screen](https://lzinga.github.io/sofa-pop/)** · [Join on a phone](https://lzinga.github.io/sofa-pop/phone.html) · [Try it solo](https://lzinga.github.io/sofa-pop/practice.html)

Five family party games for **3–10 players**. Share one TV or computer screen and use your phones as controllers. Everyone plays in a browser.

[![Sofa Pop! main menu with a star bouncing on a red sofa beside the Host a party button](docs/sofa-pop.png)](https://lzinga.github.io/sofa-pop/)

## Start a party

1. Open [Sofa Pop!](https://lzinga.github.io/sofa-pop/) on the shared screen. Choose **Host a party**, pick a game and select **Play**.
2. Scan the TV's QR code with each phone, or [enter the room code](https://lzinga.github.io/sofa-pop/phone.html). Choose a character and a name.
3. The first player to join can tap **Start round**. Watch the TV for instructions and use your phone to play. To switch games, choose **Change game** on the TV. **Pick a game** keeps everyone connected. **New QR** disconnects the phones so the next game starts with a fresh code.

## Pick a game

[![The five illustrated games on one shelf](docs/game-shelf.png)](https://lzinga.github.io/sofa-pop/)

| Game | Players | How to play |
| --- | --- | --- |
| [Copycats · Operation Second Dinner](games/copycats/README.md) | 4–10 | One hungry cat gets a different question. Compare answers and drawings to catch the bluff before they sneak a second dinner. |
| [Front Page Faces](games/front-page-faces/README.md) | 3–10 | Turn a selfie, gallery photo or cartoon face into tomorrow's front page. Vote for your favourite before the artists are revealed. |
| [Noise Complaint](games/noise-complaint/README.md) | 3–10 | Tell a story with three sounds chosen by name alone. Everyone hears the result together on the TV. |
| [Wild Cards](games/wild-cards/README.md) | 3–10 | Write punchlines, vote on anonymous pairs and see what happens when Flip changes the question. |
| [Sketchy Business](games/sketchy-business/README.md) | 3–8 | Draw a silly secret phrase, invent fake titles for each other’s drawings and spot the real one. |

Playing alone? Open the [practice room](https://lzinga.github.io/sofa-pop/practice.html) on a computer to try the TV and four virtual phones in one browser.

[Game night controls](#game-night) · [How phones connect](#how-phones-connect) · [Room privacy](#github-pages-and-room-privacy) · [Build and test](#build-test-and-host) · [Developer handoff](AGENTS.md)

## Run locally

Sofa Pop! is written in TypeScript, with screens in JSX and SCSS. Install Node.js LTS and run `npm ci` once in the project folder.

Run **Start.cmd** or **npm start** in this folder and leave the server running. Open [Practice room](http://localhost:3218/practice.html) in a desktop browser. Choose **Host a party → Copycats → Play** on the TV. Pick a different cat in each of the four phone panels, then press **Start round** on the first phone or on the TV. Use the numbered buttons to enlarge one phone for drawing and **All** to switch back. Answer and vote on each phone. The TV moves on by itself.

To try **Wild Cards**, choose **Host a party → Wild Cards → Play** and pick a different card on each phone.

Practice uses private browser message channels and the normal game rules. Everyone at the monitor can see the prompts. It does not test Wi-Fi or PeerJS. To exercise PeerJS on one computer, open [the TV](http://localhost:3218) and enter its code in separate [phone tabs](http://localhost:3218/phone.html). On physical phones use the TV QR on the same Wi-Fi. Localhost on a phone points to that phone. Guest network isolation or blocked .local discovery may prevent joining.

Copycats uses recorded upright bass, piano, electric guitar, trumpet and saxophone with synthesized percussion. The score responds to arrivals, writing, completed answers, voting and the outcome. Wild Cards has two original tracks and its own recorded host, Flip. Open **Settings → Sound studio** to preview the title and lobby themes. In **Button and round sounds**, select a game to hear its controls, submissions, votes, timer stages and extra-time chime. Copycats previews the first cat’s reply and uses each player’s own cat during play.

## Game night

Before you start, set the screen timeout on every phone to five minutes or longer, or the phones lock themselves while everybody watches the TV. Click once on the TV page so that the browser allows sound.

1. On the TV choose **Host a party**, a game, then **Play**. Everyone scans the QR code and chooses a character.
2. The first player to join runs the show. Their phone has **Start round**, the main button of every TV screen, **Pause**, **Mute TV** and **Return to lobby**. During timed input the host can still tap **+15 s** beside the phone timer. On the TV open **•••** in the top left for round controls. If the host's phone is offline for about ten seconds, the next player takes over until it returns. Ending the room, choosing another game, locking the room and freeing seats stay on the TV.
3. **All instructions are on the TV.** Phones show the question, input and remaining time.

| Step | On the TV | Moves on |
| --- | --- | --- |
| Rules | Illustrated steps and scoring, once per lobby visit | When the host presses |
| Brief | What to do this round. Right after the rules it is only a line or two | After the first round, phones open during the six-second brief |
| Write | Title, reminder and who has sent. A friendly line about slow players | 2 seconds after all answers arrive or the clock expires |
| Reveal | Cards are dealt, front pages open or stories play, one at a time | By itself, then voting opens |
| Vote | The question and how many have voted. Nobody can vote for themselves | 2 seconds after everyone votes or 25 seconds expire |
| Result | A short suspense, the result, then an encore of the winner. Copycats has no encore, and Noise Complaint skips it above six players | After 6 seconds, including any encore |
| Final scores | Places after three rounds in Wild Cards, one to three in Sketchy Business and four in the other games | **New game** keeps the seats. Front Page Faces turns the pages of a closing newspaper first |

Watch the paw ring empty in Copycats, read the print deadline in Front Page Faces, or follow the sound meter shrinking toward the bottom left in Noise Complaint. Each TV indicator shows the exact time left. Phones keep the same numerical countdown across all games.

The TV starts the clock after the instructions. Copycats allows 30 seconds for text, 60 for sketches, 20 for snacks and 15 for the meter. Front Page Faces gives 90 seconds. Noise Complaint gives 45. Wild Cards allows 60 seconds for two answers or 35 for the finale, then 12 seconds per paired vote or 25 for the finale. The TV and host phone can add 15 seconds repeatedly. During the last ten seconds the clocks turn red and the TV ticks faster. With narration on, the game’s host warns at ten seconds or at five if busy. A local English voice can cover an unavailable warning.

At zero, the TV sends what a Copycats player has so far, fills in missing answers and uses an emoji for an unfinished photo. Noise Complaint sends three beat positions to the TV as you edit. When time runs out, your chosen sounds stay in place and the TV fills any gaps with different sounds from your eight pads. Late votes abstain. With no votes, nobody earns points. Card order is shuffled once per round. Photo ballots use numbered editions until voting ends.

The TV keeps prompts, entries and the countdown in view. Open **•••** for the current action, extra time, pause, sound and returning to the lobby. Opening the menu leaves the clock running. Tap outside it to close it.

If a phone drops out, wake it, or open the link again in the same browser. Its seat, answer and points are kept. The TV waits only when it needs that phone, so one that locks itself during a show or after its answer holds nobody up. After 30 seconds offline, or a long silence, the host can choose **Go without ...**. The missing player joins the next question when they return. The input deadline continues during a disconnection unless paused. Wild Cards restores the latest draft the TV received and fills empty cards at timeout. Typed answers in Copycats and Sketchy Business and the beats in Noise Complaint come back too. Otherwise reloading a phone drops an answer that has not been sent. **Try again**, a lost connection and a swipe back keep it.

The TV remembers which prompts it has shown, also on another evening in the same browser. A prompt returns once all of them have been used. Clearing the browser's data for the site starts them over.

A match can start while a phone in the lobby is asleep, as long as enough others are awake. It joins the next question. Somebody new can join in the lobby or while the final scores are up.

| Game | Players | Activity |
| --- | --- | --- |
| Copycats | 4–10 | Your phone shows your role. Only the copycat gets the alternate question, and they must bluff. Text, drawing, snacks and a 0 to 10 Meow Meter. The TV shows the answers first and the real question when voting opens. Catch the copycat with a unique highest vote count. A tie lets them escape. |
| Front Page Faces | 3–10 | Take a selfie, pick a photo or borrow a famous face. Crop and zoom your photo, then smudge, grow, swirl, draw and add stickers to fit the story. In the last round earlier faces can be reworked. Vote for the best front page. |
| Noise Complaint | 3–10 | Choose three distinct sounds by name from eight silent pads to answer a silly prompt. The TV performs every story by itself. Each round is judged another way. |
| Wild Cards | 3–10 | Vote on pairs, vote again with a new question in The Flip, then answer one shared question. |

Wild Cards divides 100 points per matchup by vote share, 50 per Flip question and 200 in the finale. In Front Page Faces and Noise Complaint each vote pays one point and the top card one more, and ties all get it. Copycats pays two points for spotting the copycat and three for escaping.

The TV plays the shared Sofa Pop host in the lobby and a different recorded host for each of the five games. Public prompts keep their separate reader. The recordings ship with the game, so narration needs no voice service or model download. In **Settings**, adjust master, music, effects and announcer levels separately. **Host captions** shows the scripted lines even with sound muted. **Timer sounds** controls the last ten seconds of ticks, the spoken warning, the buzzer and the extra-time chime. Noise Complaint stories follow the master level so you can turn down effects and still hear the entries.

Pictures are 480-pixel JPEGs. They stay in the memory of the phone and the TV page until the match is over, or the closing newspaper with the winners, are never written to disk and never go to other phones. Only use pictures of people who are happy to be on TV. The browser and device determine camera availability.

TV round controls support pointer, touch, keyboard and directional remote events. Arrow keys move between controls. Use Enter or OK to activate. During rounds, Escape or remote Back opens and closes the TV controls. With the controls closed and nothing focused, OK advances when the main action is available. A gamepad moves between controls in menus and rounds alike.

`core/RoundScreen.ts` runs a match on the TV. `core/StepRound.ts` holds private prompts, one answer per seat and step, validation and results. `core/Absence.ts` decides who is missing and when the host may go on. `core/Announcer.ts` picks spoken lines. Each game supplies its own `round.ts` made from the steps in `core/steps/`.

## Server and lobby

Use a current Node.js LTS installation. On Windows, double-click **Start.cmd** and open [the TV screen](http://localhost:3218). From a terminal run `npm ci` once and `npm start`. Stop the server with Ctrl+C. Set `PORT` to use another port than 3218.

1. On the TV choose **Host a party → Copycats → Play**.
2. Scan the code on the same Wi-Fi. The local host advertises a .local name, follows the computer to another network and runs its own PeerJS signaling server. The network must support local name discovery and communication between devices. The name is kept in `tv-name.local`, which Git ignores, so open phone pages and the code still work after the server restarts. Delete the file for a new name. **Join here** also works directly on the TV.
3. Pick a cat, optionally enter a name and try a reaction. Reload the same phone tab to get the same seat back. A new tab in the same browser takes over the seat when the old one is closed, or on a phone when it is in the background.
4. On the TV choose **Join here → Use a custom name** to open the on-screen keyboard. Use the arrows and OK, click the keys, or type directly. Choose **Done**, then pick a character. To change a TV player’s name, select their seat and choose **Rename**. Clear the field to restore the character name. Phone players edit their own names.
5. Use **Lock room** to pause new players or select a seat to free it. **Change game → Pick a game** returns to the shelf. The room, its code and its phones stay, and everybody picks a new character in the next game. A lock keeps strangers out and lets the people who already played back in. **Home** on the shelf ends the party and closes the room. Waiting phones show the picker automatically when the room is unlocked and has space.

## How phones connect

The browser tab on the TV runs the whole game. It holds the rules, prompts, answers and scores. Every phone talks to the TV and never to another phone. [PeerJS](https://peerjs.com) sets up those connections with WebRTC, which browsers have built in.

![Phones 1 and 2 exchange game messages directly with the TV browser tab, which runs the whole game. GitHub Pages only delivers the web page, and the PeerJS server only helps phones join and reconnect.](docs/diagrams/connections.png)

Thick lines carry the game. Dotted lines only help phones get in. This is what happens when somebody joins on the public site:

![The TV registers the room with the PeerJS server. The phone scans the QR code and asks the server for the TV. The server passes on the offer and the answer. Then the phone and the TV talk directly: hello with proof of the room code, the lobby and questions, answers and votes.](docs/diagrams/joining.png)

If a network blocks the direct connection, a relay passes the messages on:

| | Public site | Local server (`npm start`) |
| --- | --- | --- |
| Web page | GitHub Pages | Your computer |
| Introductions | PeerJS's free server | Your computer |
| Relay | PeerJS's free shared relays, without a guarantee | Your computer |
| Room code | 16 characters | 6 characters |
| Internet | Needed to join and reconnect | Not needed |

What that means on game night:

- If the TV tab closes or reloads, the room is gone. The browser asks first, and supported browsers keep the TV awake while the room is open. A seated phone requests a screen wake lock during play and releases it on return to the lobby. Battery saving settings can override this.
- If the PeerJS server goes down, connected phones usually keep playing. New phones cannot join and dropped phones cannot return until it is back.
- "Can't connect to the TV" on a phone means that its network blocks the connection. Use the same Wi-Fi as the TV, without a VPN.
- A phone that drops out gets its seat back and sends its latest draft again.
- Direct connections show the devices each other's network address. See [room privacy](#github-pages-and-room-privacy).

The code is in `core/net/party.ts`, with the rooms in `core/net/room.ts` and the local relay in `core/net/relay.ts` and `tools/relay.ts`. The diagrams are drawn from the `.mmd` files in `docs/diagrams/`. After a change, paste one into [Mermaid Live](https://mermaid.live) and save the PNG over the old one.

## Controls and sound

| Input | Move focus | Select | Back |
| --- | --- | --- | --- |
| Keyboard | Arrows, Tab or Shift+Tab | Enter or Space | Escape |
| Compatible TV remote | Direction keys | OK or Select | Back |
| Standard gamepad | D-pad or first pad's left stick | Button 0 (A) | Button 1 (B) |

Mouse and touch activate on release. Drag off a control to cancel. Remote and gamepad support depends on the browser exposing those events. The shelf shows up to eight games per page. The bar at the bottom describes the highlighted game. Additional games automatically reveal **Previous** and **Next**, which wrap around.

Open **Settings → Sound studio → Recordings** to browse the audio library. Filter by game or sound type, then search for a phrase or an event. Choose **Variations** to compare alternate host takes and character submission sounds. **Play list** follows the filtered order. Tap a row to play it alone or star it to find it under **Starred** on that browser. The join editor below the library changes character entrances locally. The library always plays the originals.

Use **Settings** to set TV volume, mute and motion preferences. **Sound studio** opens a separate tab with its own listening volume. Pick a track or a character, adjust pitch, then preview and save. The join level applies to all characters. Custom clips stay in that browser, must decode successfully and can be up to 500 KB. Playback is limited to two seconds. Choose **Restore original** to remove an override. Muting or switching soundtracks cancels queued entrances.

## Source layout

| Location | Ownership |
| --- | --- |
| `core/` | Rounds, input and focus, audio mixer and game interfaces |
| `core/menu/` | Page changes, buttons, panels and the lobby that every game uses |
| `core/net/` | PeerJS transport, QR links, private room views, actions and seat recovery |
| `src/menu/` | Home, shelf and settings |
| `src/` | Soundtrack, catalog, TV boot, phone shell and sound studio |
| `games/copycats/` | Copycats roster, host and phone rules, title and lobby scenes, poses, art, music and sounds |
| `games/front-page-faces/`, `games/noise-complaint/` | Rules, phone input, cover art, character rosters, music and sounds |
| `core/steps/` | Reusable steps any game can ask players to do: type, pick, draw, vote |
| `core/view.tsx` | Helpers for writing screens in JSX |
| `src/kit.scss` | Colors and helpers for the styles of every game |
| `src/extras/` | Things that join in with every game, one file each. Vibration on Android phones is one |
| `src/screens/` | The Screens page for making games |
| `tools/` | Sprite packing, web build and optional LAN signaling, relay and discovery |
| `dist/` | Generated static website. Edit source files and rebuild instead of changing this directory. |

## Update a game

- Replace a cat’s individual PNG in `games/copycats/art/sprites/`. The [live cast grid](http://localhost:3218/grid.html?game=copycats), TV, phones and studio all read the same generated sheet. Use the stable IDs in `games/copycats/game.json` for portraits and join sounds. See [the Copycats asset guide](games/copycats/README.md).
- Edit the pack illustration in `src/art/room/`. Keep the entire empty room in `backdrop.webp`. Each moving prop is a transparent PNG. The star holds the phone as one sprite, with separate flash lines and a glint. Edit labels and actions in `src/menu/Home.tsx`, positions in `src/menu/home.scss`, and the star, camera flash and popcorn animation in `src/menu/LivingRoom.tsx`.
- For a shelf preview, add `games/<id>/game.json` and `art/cover.png` in that folder. Copy the fields from an existing preview, match the lowercase folder ID and use status `coming-soon`. Discovery sorts by folder ID.
- For status `lobby`, export a lightweight `game` implementing `LobbyGame` from `game.ts`, and `tv` from `scenes.ts` with `gamePages(game,{colors,sound})`. Supply matching character PNGs and WAVs. Optionally export a `music` list from `audio/music.ts`. Keep Tone imports out of the game definition.
- Run `npm run new-game -- space-chefs "Space Chefs"` to start a new game. It already plays: everybody writes, then votes. Then change its rules, prompts and art. Open [Screens](http://localhost:3218/screens.html) to see any screen of it while you edit. See [the handoff](AGENTS.md) for the steps a game can use.
- Run `npm run register` to regenerate `src/catalog.ts`, `src/scenes.ts`, `src/tracks.ts`, `src/recordings.ts`, `src/backdrops.ts` and `src/extras.ts`. Changes made directly in those generated files will be overwritten. The start, check and build commands run registration automatically.

The build packs the cast sheets and checks that every picture a page asks for exists. If a picture fails to load, choose **Retry** or **Go back** where available.

The shared lobby assumes a character picker, a ten-seat maximum and game-specific reaction buttons. The catalog, TV and sound studio have separate entry points so phones only load their controller and art.

## Real-time phone controllers

For continuous play, supply `live` on your game definition and omit `round`, `rounds` and `scoring`. Keep the regular lobby and how-to steps. The TV and host phone show **Start game**. The shelf games do not use it.

- In `phone(root, seat, set)`, build your controls inside root. Call `set(x, y, jump)` with the current stick position and a numeric button state. Call `set()` on release or pointer cancellation. Each game defines what its values mean.
- In `tv({root, players, read, frame, finish})`, draw inside `root`, which fills the TV. Plain elements, a canvas or a graphics library of the game all work. Pass `frame` a function that runs for every frame with the milliseconds since the last one, and read `const [x=0, y=0, jump=0] = read(player.number)` in it. Validate ranges before applying movement. Call `finish()` to return to the lobby. Either setup function can return a cleanup function for listeners and timers.
- Each input replaces the previous state for that seat. Up to 16 finite numbers travel over the existing connection, with changes spaced about 30 ms apart. Held controls refresh every 100 ms. After 350 ms without input the TV reads an empty array. Short taps can be coalesced, so use held states for movement and a changing counter for discrete presses.

See [the two-player example](tests/fixtures/live.ts). It runs only in the browser test and adds no public shelf card.

## GitHub Pages and room privacy

Open [the TV](https://lzinga.github.io/sofa-pop/) and have each player scan the QR. For manual entry, use [the phone page](https://lzinga.github.io/sofa-pop/phone.html) and type all four groups. Only share the TV screen with intended players. Lock the room after everyone joins. Anyone who sees the QR or code can try to join. End the game to retire the invite.

Hosted codes use 16 random characters. The QR carries the code in a URL fragment, which the hosted phone clears on startup. Manual entry stays out of the URL. The app sends a separate derived routing ID to PeerJS and checks a distinct credential over the game channel. There is no app analytics or error reporting. GitHub and network providers can still observe ordinary connection metadata. Browser or QR scanner history and screenshots are outside the app's control.

A hosted phone keeps a derived credential and seat token in tab session storage for reloads. Resume checks a two-hour expiry and the phone clears the current credential on a received room closure. The seat token also stays in local storage under the routing ID, so scanning the code again in a new tab continues in the same seat. It opens nothing without the code, and it goes away when the room closes or after two hours without use. Treat browser storage as private. Other projects on the same Pages origin can share storage. Use a dedicated origin if hosting alongside untrusted apps. A display name may be remembered locally.

Local rooms use shorter six-character codes on a trusted network. Local HTTP and the fallback WebSocket relay do not provide HTTPS transport security. Practice stays on one computer.

The Pages workflow runs on main, tests the rules, builds the project and deploys only the generated dist directory. The build job has read-only repository access. The deploy job receives Pages and identity permissions. Keep Pages configured for GitHub Actions and HTTPS.

## Room lifecycle

The pack supplies a shared PeerJS namespace through `src/connection.ts`. Keep it identical on the TV and phone. The local server uses HTTP on localhost or a .local hostname. Hosted HTTPS builds keep the current site path, including a GitHub Pages project prefix. Local discovery requires a usable hostname. The TV never falls back to displaying a numeric address.

With the local server, a phone whose direct connection has not opened after four seconds talks to the TV through the server instead. `tools/relay.ts` passes the packed messages on and `core/net/relay.ts` makes both ends look like PeerJS connections, so `host()` treats all phones alike. Only `localhost` on the computer that runs the server can register as the TV of a room. Hosted and practice mode have no relay.

Keep a single `Session` for the evening. Use `visit()` to switch games and `rest()` for the shelf. The TV owns the room in memory. Use `suspend()` and then `connect()` to replace the connection while preserving seats and the room lock. Use `close()` when ending the party or requesting a fresh QR. Reloading the TV loses the room. Reloading or reopening a phone page can restore its seat while that room is active. If two tabs share a seat, the newer one keeps it.

Game-specific actions belong in the game's lobby module. Validate them on the host and send each controller only its own view. The Copycats reaction handler and `tests/core.test.ts` demonstrate how to check the sender's seat and allowed actions.

## Buttons and sounds

Menu buttons are real `<button>` elements, so keyboard, remote, gamepad, touch and screen readers all reach them.

```tsx
import { Button } from '../../core/menu/parts'

<Button class="gold printed" icon="play" tone="launch" onClick={play}>Play</Button>
```

`tone` picks the sound of a press. Pass `sound:{buttons}` to `gamePages` to change the sounds of a game. It can override any of `focus`, `down`, `select`, `launch` and `back`. Missing events use the pack sounds in `src/audio/buttons.ts`. Each event accepts a short synthesized chord, a packaged clip or `false` for silence.

```ts
import type { ButtonSounds } from '../../../core/feedback'

export const buttons: ButtonSounds = {
  focus: { notes: [76], decay: 0.1, level: 0.05 },
  select: { notes: [72, 76, 79], wave: 'triangle', step: 0.06 },
  back: false,
}
```

Notes are MIDI pitches. Timing values are seconds. The mixer creates the tones in Web Audio and sends them through the same volume and mute controls as the music. If a browser blocks autoplay, the first press unlocks sound. Hovering alone never requests an unlock.

For a recording, put a WAV, MP3, OGG or M4A in `games/<id>/audio/ui/` and use `{ sample: 'games/<id>/audio/ui/click.wav', level: 0.4 }`. Pack-wide recordings go in `src/audio/ui/`. Keep both folders flat, because the build skips subfolders, and add a line to `CREDITS.txt` for every recording.

## Build, test and host

- `npm run check` checks TypeScript.
- `npm run build` validates assets and prepares **dist/** with the TV, phone controller, studio, sprite sheets and attribution files. Upload the contents to a static HTTPS host such as GitHub Pages. Hosted rooms use PeerJS cloud signaling. No deployment happens during a build.
- `npm start` builds into a temporary folder on each launch. Same-size roster PNG replacements update live. Restart for other source edits. Each game can specify a `spriteFolder` under its art folder, defaulting to `cast`.
- `npm run test:browser` runs the local server and Playwright test. Install a browser with `npx playwright install chromium` or set `SOFA_CHROMIUM` to an existing Chromium executable. The test maps the .local hostname in Chromium, compares the actual TV QR pattern with the phone link and exercises ten real PeerJS connections. It also checks failed cover recovery, title artwork, manual code entry, long names, room capacity, locked-room reconnection and fresh rooms. Set `SOFA_PREVIEW` to save screenshots.
- `npm run test:hosted` rebuilds the release and serves it in Chromium at a simulated HTTPS project path. It checks the TV, shelf, title, phone entry and studio recording without publishing or connecting to PeerJS cloud.
- `npm run test:buttons` checks touch, keyboard, release cancellation, distinct menu chimes, mute and reduced motion using the same browser setup.
- `npm run test:relay` plays a round with phones that cannot open a direct connection, and restarts the server.
- `npm run test:rules` runs every unit test, including rules, scoring, missing players and the announcer.
- `npm run test:core` exercises networking, privacy and ten-seat voting without a browser.
- `npm run test:wild` plays all three Wild Cards rounds on four practice phones.
- `npm run test:family` runs one TV and four independent phone contexts across the original three games. It plays a full four-round Copycats match from the host's phone, and tests contested seats, private prompts, reloads, a Noise Complaint round on the clock, the announcer, results and room changes.
- `npm run test:ten` checks that every TV screen fits 1280x720 with small, medium and ten-player tables.
- `npm run test:missing` closes a phone in the middle of each game, goes on without it and takes it back. It needs about four minutes.
- `npm run test:drafts` starts a match without a sleeping phone and checks that unsent work survives a swipe back and a lost connection, and that the code appears once the Wi-Fi is up.
- `npm run test:sleepy` covers phones that lock themselves during the rules or after an answer, reopened links and duplicate tabs.
- `npm run test:editor` drives the photo editor with simulated touches and sends pictures from ten phones.
- `npm run test:sprites` checks a live portrait swap and restoration against a disposable copy of the source sprites.
- `npm run test:shelf` checks the shelf with two to twelve games, using keys, mouse, touch and a gamepad.
- `npm run test:evening` plays from one game to the next with the same phones, a reload in between, a locked room and the end of the party.
- `npm run test:live` checks two phones moving separate objects on the TV. Set `SOFA_PEER=1` for direct local PeerJS.
- `npm run test:practice` checks a four-controller round, seat restoration, a fresh second game, instrument downloads and TV audio output across all four phases.
- `npm run test:audio` uses Chromium to check studio preview, invalid audio rejection, saved pitch and clip settings, mute and reset.

Three variables help with the browser suites. In PowerShell set them with `$env:SOFA_GPU='1'` first.

| Variable | Effect |
| --- | --- |
| `SOFA_GPU=1` | Uses the graphics chip instead of software rendering. Much faster on a laptop. |
| `SOFA_GAME=copycats` | Runs only that game in the family, ten-player and missing-player suites. |
| `SOFA_PREVIEW=<folder>` | Saves screenshots there. |

The browser tests simulate devices. For a game-night check, scan the QR from a physical phone, put it to sleep and reopen the same tab. Verify seat recovery, the camera, TV sound, the remote or controller you intend to use, and a fresh code after choosing **New QR**.

For a source-only move, omit `node_modules`, `dist` and `test-results`, then run `npm ci`. Keep `CREDITS.txt` and `licenses/` with the project.
