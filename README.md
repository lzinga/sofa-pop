# Sofa Pop!

**[Host a party](https://lzinga.github.io/sofa-pop/)** · [Join on a phone](https://lzinga.github.io/sofa-pop/phone.html) · [Try it solo locally](#run-locally)

Five browser games for **3–10 players**. Put the game on a TV or shared computer and give each player a phone. No accounts or app installs required.

[![Sofa Pop! home screen with the Host a party button](docs/sofa-pop.png)](https://lzinga.github.io/sofa-pop/)

## Start a party

1. On the shared screen, choose **Host a party**, pick a game and press **Play**. Leave that tab open. Reloading it ends the room.
2. On each phone, scan the QR code or [enter all four groups of the room code](https://lzinga.github.io/sofa-pop/phone.html). Pick a character and keep its name or type your own.
3. Once enough players have joined, press **Start round** on the TV or the first phone to join. Watch the TV for instructions and keep your phone answers secret.

## Pick a game

[![The five games on the Sofa Pop! shelf](docs/game-shelf.png)](https://lzinga.github.io/sofa-pop/)

| Game and rules | Players | Minutes | What you do |
| --- | --- | --- | --- |
| [Copycats · Operation Second Dinner](games/copycats/README.md) | 4–10 | 12–15 | One hungry cat gets a different question. Compare answers and sketches to catch the cat angling for a second dinner. |
| [Front Page Faces](games/front-page-faces/README.md) | 3–10 | 8–12 | Turn a selfie, gallery photo or cartoon face into front-page news. Vote before the artists are revealed. |
| [Noise Complaint](games/noise-complaint/README.md) | 3–10 | 7–12 | Pick three sounds by name alone. The first time you hear your story, everyone else hears it too. |
| [Sketchy Business](games/sketchy-business/README.md) | 3–8 | 8–12 | Draw a secret phrase, invent convincing titles for other players’ drawings and spot the real one. |
| [Wild Cards](games/wild-cards/README.md) | 3–10 | 7–12 | Write punchlines and vote on anonymous pairs. Then Flip changes the question under the same answers. |

## Game night

- **Run the room.** The first phone can start, pause, mute the TV and return to the lobby. On the TV, choose **Lock room** once everyone is in. Existing players can still reconnect.
- **Need more time?** Tap **+15 s** on the host phone or open **•••** on the TV. Repeat as needed. Opening the menu leaves the clock running until you choose **Pause**.
- **Lost a phone?** Wake it and reopen the same tab. After 30 seconds offline you can choose **Go without** and the player can rejoin on the next question. If the host phone drops out, another phone takes over after about ten seconds.
- **Switch games.** On the TV, **Change game → Pick a game** keeps phones connected. Choose **New QR** for a fresh room or **Home** on the shelf to end the party.

### Timing and fallbacks

| Game | Time to play |
| --- | --- |
| Copycats | 30 seconds to type, 60 to sketch, 20 for snacks or 15 for the Meow Meter |
| Front Page Faces | 90 seconds to make a front page |
| Noise Complaint | 45 seconds to arrange three distinct sounds |
| Sketchy Business | 75 seconds to draw, 40 to write a title and 25 to guess |
| Wild Cards | 60 seconds for two answers or 35 for the finale. Paired votes take 12 seconds and the final vote takes 25. |

The TV gives a countdown warning. At zero, Copycats fills in missing entries, Noise Complaint keeps chosen beats and fills empty slots, and Wild Cards fills blank cards. Front Page Faces uses an emoji for a missing photo. Only submitted votes count. With no votes, nobody scores.

## Controls and sound

Use **Esc** or remote **Back** to toggle round controls. Mouse and touch activate on release. Drag off a control to cancel.

| Input | Move focus | Select | Back |
| --- | --- | --- | --- |
| Keyboard | Arrows, Tab or Shift+Tab | Enter or Space | Escape |
| Compatible TV remote | Direction keys | OK or Select | Back |
| Standard gamepad | D-pad or first pad's left stick | Button 0 (A) | Button 1 (B) |

Each game has its own recorded announcer. In **Settings**, adjust music, effects and announcer levels, enable **Host captions** or turn off **Timer sounds**. Noise Complaint stories follow the master volume so you can lower the effects and still hear the entries.

## Run locally

Install Node.js LTS. On Windows, double-click **Start.cmd**. Alternatively, run these commands in the project folder.

```sh
npm ci
npm start
```

Open [the local TV](http://localhost:3218/) on the computer running the server. Leave it running while you play. Press Ctrl+C to stop it. Set `PORT` before starting to change the default port.

**Practice and Sound Studio are local tools.** GitHub Pages and static exports leave out their menu buttons, pages and scripts. The public games still include their music, voices and sound effects.

| Local tool | How to use it |
| --- | --- |
| [Practice](http://localhost:3218/practice.html) | Select **Practice on this computer** on the shelf. Pick a game, choose four different characters in the phone panels and start the round. Use the numbered buttons to enlarge one phone or **All** to see all four. |
| [Sound Studio](http://localhost:3218/studio.html) | Open **Settings → Sound studio**. Filter **Recordings** by game, search a line, compare **Variations** or star favourites. Preview button sounds, timer cues and character entrances. |
| [Screens](http://localhost:3218/screens.html) | Preview individual screens while developing a game. |
| [Cast grid](http://localhost:3218/grid.html?game=copycats) | Inspect the portraits generated from the same sprites used by the TV and phones. |

Practice shows every private prompt on one monitor and uses browser message channels. To test real connections, use separate [phone tabs](http://localhost:3218/phone.html) or scan the TV code on phones sharing the computer’s Wi-Fi. On a phone, `localhost` points to the phone itself. Guest networks may block device discovery.

Sound Studio saves entrance overrides in that browser. Custom clips can be up to 500 KB and play for up to two seconds. Choose **Restore original** to remove an override. The recordings library always plays the originals.

## How phones connect

The TV tab runs the game and holds the room in memory. Each phone connects to the TV through [PeerJS](https://peerjs.com). If joining fails, try the same Wi-Fi without a VPN and make sure the TV tab is still open.

| | Public site | Local server (`npm start`) |
| --- | --- | --- |
| Web page | GitHub Pages | Your computer |
| Introductions | PeerJS's free server | Your computer |
| Relay | Depends on WebRTC relay availability | Your computer |
| Room code | 16 characters | 6 characters |
| Internet | Needed to join and reconnect | Not needed |

<details>
<summary>Connection and joining diagrams</summary>

![Phones 1 and 2 exchange game messages directly with the TV browser tab, which runs the whole game. GitHub Pages only delivers the web page, and the PeerJS server only helps phones join and reconnect.](docs/diagrams/connections.png)

Thick lines carry the game. Dotted lines only help phones get in. This is what happens when somebody joins on the public site.

![The TV registers the room with the PeerJS server. The phone scans the QR code and asks the server for the TV. The server passes on the offer and the answer. Then the phone and the TV talk directly: hello with proof of the room code, the lobby and questions, answers and votes.](docs/diagrams/joining.png)

The code is in `core/net/party.ts`, with the rooms in `core/net/room.ts` and the local relay in `core/net/relay.ts` and `tools/relay.ts`. The diagrams are drawn from the `.mmd` files in `docs/diagrams/`. After a change, paste one into [Mermaid Live](https://mermaid.live) and save the PNG over the old one.

</details>

## GitHub Pages and room privacy

Share the QR and room code only with your group. Lock the room once everyone joins. A direct connection can expose network addresses to the connected devices.

**Front Page Faces** sends a rendered 480 × 480 JPEG to the TV. The game keeps pictures in memory for the match and closing newspaper. It does not publish them to GitHub Pages or send them to other phones. Use photos everyone is happy to show on the big screen. If the camera is unavailable, choose a gallery photo or a cartoon face.

<details>
<summary>Room codes, browser storage and reconnects</summary>

Hosted codes use 16 random characters. The QR carries the code in a URL fragment, which the hosted phone clears on startup. Manual entry stays out of the URL. The app sends a separate derived routing ID to PeerJS and checks a distinct credential over the game channel. There is no app analytics or error reporting. GitHub and network providers can still observe ordinary connection metadata. Browser or QR scanner history and screenshots are outside the app's control.

A hosted phone keeps a derived credential and seat token in tab session storage for reloads. Resume checks a two-hour expiry and the phone clears the current credential on a received room closure. The seat token also stays in local storage under the routing ID, so scanning the code again in a new tab continues in the same seat. It opens nothing without the code, and it goes away when the room closes or after two hours without use. Treat browser storage as private. Other projects on the same Pages origin can share storage. Use a dedicated origin if hosting alongside untrusted apps. A display name may be remembered locally.

Local rooms use shorter six-character codes on a trusted network. Local HTTP and the fallback WebSocket relay do not provide HTTPS transport security. Practice stays on one computer.

</details>

## Build, test and host

- `npm run check` checks TypeScript. Run `npm run test:rules` for the unit tests.
- `npm run build` validates assets and creates `dist/` with the TV, phone controller, cast grid, game assets and credits. To export to a new directory outside the project, use `npm run export -- ../sofa-pop-site`.
- `npm run test:hosted` rebuilds the site and tests it under a simulated HTTPS project path. It checks joining, reconnects, game audio and the exclusion of local tools.
- [The Pages workflow](.github/workflows/pages.yml) runs the rules tests and builds on pushes to `main`. It publishes only `dist/`. For a fork, select GitHub Actions as the Pages source and use HTTPS.

<details>
<summary>Browser setup and full test list</summary>

Install Chromium with `npx playwright install chromium` or set `SOFA_CHROMIUM` to an existing executable.

- `npm run test:sketchy` plays Sketchy Business in the browser.
- `npm run test:screens` checks the local screen preview tool.
- `npm start` builds into a temporary folder on each launch. Same-size roster PNG replacements update live. Restart for other source edits. Each game can specify a `spriteFolder` under its art folder, defaulting to `cast`.
- `npm run test:browser` checks the TV QR, manual entry, artwork recovery, long names, ten PeerJS connections, locked rooms and reconnection.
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
- `npm run test:audio` uses Chromium to check local studio previews, game-specific button and round sounds, invalid audio rejection, saved pitch and clip settings, mute and reset.

Optional browser test settings follow. In PowerShell, use `$env:SOFA_GPU='1'` to enable GPU rendering.

| Variable | Effect |
| --- | --- |
| `SOFA_GPU=1` | Uses the graphics chip instead of software rendering. Much faster on a laptop. |
| `SOFA_GAME=copycats` | Runs only that game in the family, ten-player and missing-player suites. |
| `SOFA_PREVIEW=<folder>` | Saves screenshots there. |

The browser tests simulate devices. For a game-night check, scan the QR from a physical phone, put it to sleep and reopen the same tab. Verify seat recovery, the camera, TV sound, the remote or controller you intend to use, and a fresh code after choosing **New QR**.

For a source-only move, omit `node_modules`, `dist` and `test-results`, then run `npm ci`. Keep `CREDITS.txt` and `licenses/` with the project.

</details>

## Developing games

Start with the [developer handoff](AGENTS.md). Run `npm run new-game -- space-chefs "Space Chefs"` to generate a playable example. The shared engine supports both step-based games and real-time phone controllers.

<details>
<summary>Source layout, game setup, networking and audio examples</summary>

### Source layout

| Location | Ownership |
| --- | --- |
| `core/` | Rounds, input and focus, audio mixer and game interfaces |
| `core/menu/` | Page changes, buttons, panels and the lobby that every game uses |
| `core/net/` | PeerJS transport, QR links, private room views, actions and seat recovery |
| `src/menu/` | Home, shelf and settings |
| `src/` | Soundtrack, catalog, TV boot, phone shell and sound studio |
| `games/copycats/` | Copycats roster, host and phone rules, title and lobby scenes, poses, art, music and sounds |
| `games/front-page-faces/`, `games/noise-complaint/`, `games/sketchy-business/`, `games/wild-cards/` | Rules, phone input, cover art, character rosters, music and sounds |
| `core/steps/` | Reusable steps any game can ask players to do: type, pick, draw, vote |
| `core/view.tsx` | Helpers for writing screens in JSX |
| `src/kit.scss` | Colors and helpers for the styles of every game |
| `src/extras/` | Things that join in with every game, one file each. Vibration on Android phones is one |
| `src/screens/` | The Screens page for making games |
| `tools/` | Sprite packing, web build and optional LAN signaling, relay and discovery |
| `dist/` | Generated static website. Edit source files and rebuild instead of changing this directory. |

### Update a game

- Replace a cat’s individual PNG in `games/copycats/art/sprites/`. The [live cast grid](http://localhost:3218/grid.html?game=copycats), TV, phones and studio all read the same generated sheet. Use the stable IDs in `games/copycats/game.json` for portraits and join sounds. See [the Copycats asset guide](games/copycats/README.md).
- Edit the pack illustration in `src/art/room/`. Keep the entire empty room in `backdrop.webp`. Each moving prop is a transparent PNG. The star holds the phone as one sprite, with separate flash lines and a glint. Edit labels and actions in `src/menu/Home.tsx`, positions in `src/menu/home.scss`, and the star, camera flash and popcorn animation in `src/menu/LivingRoom.tsx`.
- For a shelf preview, add `games/<id>/game.json` and `art/cover.png` in that folder. Copy the fields from an existing preview, match the lowercase folder ID and use status `coming-soon`. Discovery sorts by folder ID.
- For status `lobby`, export a lightweight `game` implementing `LobbyGame` from `game.ts`, and `tv` from `scenes.ts` with `gamePages(game,{colors,sound})`. Supply matching character PNGs and WAVs. Optionally export a `music` list from `audio/music.ts`. Keep Tone imports out of the game definition.
- Open [Screens](http://localhost:3218/screens.html) to preview your game as you edit. The starter game lets everyone write and vote.
- Run `npm run register` to regenerate `src/catalog.ts`, `src/scenes.ts`, `src/tracks.ts`, `src/recordings.ts`, `src/backdrops.ts` and `src/extras.ts`. Changes made directly in those generated files will be overwritten. The start, check and build commands run registration automatically.

The build packs the cast sheets and checks that every picture a page asks for exists. If a picture fails to load, choose **Retry** or **Go back** where available.

The shared lobby assumes a character picker, a ten-seat maximum and game-specific reaction buttons. The catalog, TV and sound studio have separate entry points so phones only load their controller and art.

### Real-time phone controllers

For continuous play, supply `live` on your game definition and omit `round`, `rounds` and `scoring`. Keep the regular lobby and how-to steps. The TV and host phone show **Start game**. The shelf games do not use it.

- In `phone(root, seat, set)`, build your controls inside root. Call `set(x, y, jump)` with the current stick position and a numeric button state. Call `set()` on release or pointer cancellation. Each game defines what its values mean.
- In `tv({root, players, read, frame, finish})`, draw inside `root`, which fills the TV. Plain elements, a canvas or a graphics library of the game all work. Pass `frame` a function that runs for every frame with the milliseconds since the last one, and read `const [x=0, y=0, jump=0] = read(player.number)` in it. Validate ranges before applying movement. Call `finish()` to return to the lobby. Either setup function can return a cleanup function for listeners and timers.
- Each input replaces the previous state for that seat. Up to 16 finite numbers travel over the existing connection, with changes spaced about 30 ms apart. Held controls refresh every 100 ms. After 350 ms without input the TV reads an empty array. Short taps can be coalesced, so use held states for movement and a changing counter for discrete presses.

See [the two-player example](tests/fixtures/live.ts). It runs only in the browser test and adds no public shelf card.

### Room lifecycle

The pack supplies a shared PeerJS namespace through `src/connection.ts`. Keep it identical on the TV and phone. The local server uses HTTP on localhost or a .local hostname. Hosted HTTPS builds keep the current site path, including a GitHub Pages project prefix. Local discovery requires a usable hostname. The TV never falls back to displaying a numeric address.

With the local server, a phone whose direct connection has not opened after four seconds talks to the TV through the server instead. `tools/relay.ts` passes the packed messages on and `core/net/relay.ts` makes both ends look like PeerJS connections, so `host()` treats all phones alike. Only `localhost` on the computer that runs the server can register as the TV of a room. Only the local server provides this WebSocket fallback.

Keep a single `Session` for the evening. Use `visit()` to switch games and `rest()` for the shelf. The TV owns the room in memory. Use `suspend()` and then `connect()` to replace the connection while preserving seats and the room lock. Use `close()` when ending the party or requesting a fresh QR. Reloading the TV loses the room. Reloading or reopening a phone page can restore its seat while that room is active. If two tabs share a seat, the newer one keeps it.

Game-specific actions belong in the game's lobby module. Validate them on the host and send each controller only its own view. The Copycats reaction handler and `tests/core.test.ts` demonstrate how to check the sender's seat and allowed actions.

### Buttons and sounds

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

</details>
