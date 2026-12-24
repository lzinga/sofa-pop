# Sofa Pop! • Phaser 4 + TypeScript

New to the project? Start with the [developer handoff](AGENTS.md). Each game has its own rules, code map and playtest checklist.

- [Copycats · Operation Second Dinner](games/copycats/README.md)
- [Front Page Faces](games/front-page-faces/README.md)
- [Noise Complaint](games/noise-complaint/README.md)

This standalone TypeScript project includes its own art, recordings, networking and build tools. The default shelf preserves the original Copycats lobby preview. Choose **Playtest all three games** at the bottom of the shelf or [open the family playtest](http://localhost:3218/?playtest) after starting the server.

## Try it alone on one computer

Run **Start-Phaser.cmd** or **npm start** in this folder and leave the server running. Open [Practice room](http://localhost:3218/practice.html) in a desktop browser. Choose **Host a party → Copycats → Play** on the TV. Pick a different cat in each of the four phone panels, then press **Start round** on the TV. Use the numbered buttons to enlarge one phone for drawing and **All** to switch back. Submit all four answers, reveal them on the TV, vote on each phone and show results.

Practice uses private browser message channels and the normal game rules. Everyone at the monitor can see the prompts. It does not test Wi-Fi or PeerJS. To exercise PeerJS on one computer, open [the playtest](http://localhost:3218/?playtest) and enter the TV code in separate [phone tabs](http://localhost:3218/phone.html). On physical phones use the TV QR on the same Wi-Fi. Localhost on a phone points to that phone. Guest network isolation or blocked .local discovery may prevent joining.

Copycats uses recorded upright bass, piano, electric guitar, trumpet and saxophone with synthesized percussion. The score responds to arrivals, writing, completed answers, voting and the outcome. Open **Settings → Sound studio** to preview the title and lobby themes.

## Family playtest

1. Pick **Host a party**, choose a game, then **Play**. Everyone needs a phone for private choices. Scan the QR code on each phone and choose a character. The TV controls the round.
2. Choose **Start round** on the TV once everyone is in. Wait for every entry, then choose **Reveal entries**. Discuss and vote on the phones. You cannot vote for yourself. The TV shows progress without showing individual votes.
3. Choose **Show results**. **Play again** changes the prompt with the same seats. **Return to lobby** lets people come and go. During an unfinished round, press it twice to discard that round. **End game** returns to the shelf and closes the room.
4. If someone disconnects, reopen their original phone tab. Accepted entries and votes stay on the TV. Reloading a phone drops unsent drafts. If someone cannot reconnect, discard the round and free their seat. There is no countdown.

| Game | Players | Activity |
| --- | --- | --- |
| Copycats | 4–10 | In **Operation Second Dinner**, one cat has already eaten and copied a dinner ticket to get extra tuna. The copied ticket has a slightly different question. Everyone gets the same instructions. **Play again** cycles through short answers, drawing, a two-snack pantry raid and a 0–10 Meow Meter. Catch them with a unique highest vote count. A tie lets them escape. |
| Front Page Faces | 3–10 | React to a family headline with a selfie, gallery image or emoji. Vote for the funniest front page. |
| Noise Complaint | 3–10 | Pick four sound effects, including your secret sound. Use **Preview** on the phone and **Play story** on the TV. Vote for your favourite. |

These are repeatable prototypes. The TV controls the pace. Copycats has 15 cats for up to ten players. A drawing supports five ink colors, undo and clear. It travels as a compact list of strokes and is discarded with the round. Phone photos are cropped to a 240-pixel JPEG before submission. Only send a picture everyone in the room can see. The controller sends it to the TV over the data channel. The app keeps round entries in memory and does not save them to the studio. The browser and device determine camera availability.

TV round controls support pointer, touch, keyboard and directional remote events. Arrow keys move between controls. Use Enter or OK to activate. Escape focuses the lobby button. Gamepad navigation is limited to the Phaser menus and lobby.

The TV uses `core/RoundState.ts` for private prompts, one entry per seat, vote validation and results. Each title supplies its own `round.ts` implementing `core/round.ts`. The phone renders a step once and reuses it across roster updates. The two playtest titles use cover art for their title scenes. Regenerate their original portraits and join cues with `npx tsx tools/rosters.ts` only when updating that art.

## Server and original lobby preview

Use a current Node.js LTS installation. On Windows, double-click **Start-Phaser.cmd** and open [the TV screen](http://localhost:3218). From a terminal run `npm ci` once and `npm start`. Stop the server with Ctrl+C.

1. On the TV choose **Host a party → Copycats → Play**.
2. Scan the code on the same Wi-Fi. The local host advertises a .local name and runs its own PeerJS signaling server. The network must support local name discovery and communication between devices. **Join here** also works directly on the TV.
3. Pick a cat, optionally enter a name and try a reaction. Reload the same phone tab to get the same seat back.
4. On the TV choose **Join here → Use a custom name** to open the on-screen keyboard. Use the arrows and OK, click the keys, or type directly. Choose **Done**, then pick a character. To change a TV player’s name, select their seat and choose **Rename**. Clear the field to restore the character name. Phone players edit their own names.
5. Use **Lock room** to pause new players or select a seat to free it. **End game** closes the room and returns to the shelf. The next lobby gets a fresh code. Waiting phones show the picker automatically when the room is unlocked and has space.

## Controls and sound

| Input | Move focus | Select | Back |
| --- | --- | --- | --- |
| Keyboard | Arrows, Tab or Shift+Tab | Enter or Space | Escape |
| Compatible TV remote | Direction keys | OK or Select | Back |
| Standard gamepad | D-pad or first pad's left stick | Button 0 (A) | Button 1 (B) |

Mouse and touch activate on release. Drag off a control to cancel. Remote and gamepad support depends on the browser exposing those events. The shelf shows three games per page. Additional cards automatically reveal **Previous** and **Next**, which wrap around.

Use **Settings** to set TV volume, mute and motion preferences. **Sound studio** opens a separate tab with its own listening volume. Pick a track or a character, adjust pitch, then preview and save. The join level applies to all characters. Custom clips stay in that browser, must decode successfully and can be up to 500 KB. Playback is limited to two seconds. Choose **Restore original** to remove an override. Muting or switching soundtracks cancels queued entrances.

## Source layout

| Location | Ownership |
| --- | --- |
| `core/` | Phaser scenes, input and focus, graphics, reusable lobby widgets, audio mixer and game interfaces |
| `core/net/` | PeerJS transport, QR links, private room views, actions and seat recovery |
| `src/` | Pack menus and soundtrack, catalog, TV boot, phone shell and sound studio |
| `games/copycats/` | Copycats roster, host and phone rules, title and lobby scenes, poses, art, music and sounds |
| `games/front-page-faces/`, `games/noise-complaint/` | Playtest rules, cover art, character rosters and join sounds |
| `tools/` | Sprite packing, web build and optional LAN signaling and discovery |
| `dist/` | Generated static website. Edit source files and rebuild instead of changing this directory. |

## Update a game

- Replace a cat’s individual PNG in `games/copycats/art/sprites/`. The [live cast grid](http://localhost:3218/grid.html?game=copycats), TV, phones and studio all read the same generated sheet. Use the stable IDs in `games/copycats/game.json` for portraits and join sounds. See [the Copycats asset guide](games/copycats/README.md).
- Edit the pack illustration in `src/art/room/`. The atlas frame list is in `layout.json` and live button positions are in `buttons.json`. Edit labels and actions in `src/menu.ts`, and the star, camera flash and popcorn animation in `src/livingRoom.ts`.
- For a shelf preview, add `games/<id>/game.json` and `art/cover.png` in that folder. Copy the fields from an existing preview, match the lowercase folder ID and use status `coming-soon`. Discovery sorts by folder ID.
- For status `lobby`, export a lightweight `game` implementing `LobbyGame` from `game.ts` and a `tv` object with the game, assets and scenes from `scenes.ts`. Supply `assets.json`, `art/menu/layout.json`, the menu frames and matching character PNGs and WAVs. Optionally export a `music` list from `audio/music.ts`. Keep Phaser and Tone imports out of the phone definition.
- Run `npm run register` to regenerate `src/catalog.ts`, `src/scenes.ts` and `src/tracks.ts`. Changes made directly in those generated files will be overwritten. The start, check and build commands run registration automatically.

The build packs the menu and cast sheets and checks the title and lobby file lists. Use distinct texture keys for different assets. At runtime `PackLoader` releases outgoing screen textures while retaining shared ones. If an asset fails to load, choose **Retry** or **Go back** where available.

The shared lobby assumes a character picker, a ten-seat maximum and game-specific reaction buttons. Other gameplay can use `PartyScene` and `Session` directly. The catalog, TV and sound studio have separate entry points so phones only load their controller and art.

## Room lifecycle

The pack supplies a shared PeerJS namespace through `src/connection.ts`. Keep it identical on the TV and phone. The local server uses HTTP on localhost or a .local hostname. Hosted HTTPS builds keep the current site path, including a GitHub Pages project prefix. Local discovery requires a usable hostname. The TV never falls back to displaying a numeric address.

Create one `Session` for each game and keep the TV tab open. The TV owns the room in memory. Use `suspend()` and then `connect()` to replace the connection while preserving seats and the room lock. Use `close()` when leaving the game. Reloading the TV loses the room. Reloading the same phone tab can restore its seat while that room is active.

Game-specific actions belong in the game's lobby module. Validate them on the host and send each controller only its own view. The Copycats reaction handler and `tests/core.test.ts` demonstrate how to check the sender's seat and allowed actions.

## Buttons and sounds

`core/Button.ts` is a Phaser container with a rounded input area, moving face, icon and editable label. `PartyScene` handles pointer and keyboard focus, release, cancellation and disabled states. A scene can use it like this.

```ts
const play = this.button(800, 430, 420, 'Play', () => this.scene.start('lobby'),
  0xffce12, 106, 64, { icon: 'play', tone: 'launch', printed: true })
play.enabled(true)
play.label.setText('Join in')
```

Set `protected buttonSounds = buttons` on a title scene and pass the same `buttonSounds` into its `LobbyScene`. A game can override any of `focus`, `down`, `select`, `launch` and `back`. Missing events use the pack sounds in `src/audio/buttons.ts`. Each event accepts a short synthesized chord, a packaged clip or `false` for silence.

```ts
import type { ButtonSounds } from '../../../core/feedback'

export const buttons: ButtonSounds = {
  focus: { notes: [76], decay: 0.1, level: 0.05 },
  select: { notes: [72, 76, 79], wave: 'triangle', step: 0.06 },
  back: false,
}
```

Notes are MIDI pitches. Timing values are seconds. The mixer creates the tones in Web Audio and sends them through the same volume and mute controls as the music. If a browser blocks autoplay, the first press unlocks sound. Hovering alone never requests an unlock.

For a recording, put a WAV, MP3, OGG or M4A in `games/<id>/audio/ui/` and use `{ sample: 'games/<id>/audio/ui/click.wav', level: 0.4 }`. Pack-wide recordings go in `src/audio/ui/`. Both current themes use synthesized feedback.

## Build, test and host

- `npm run check` checks TypeScript.
- `npm run build` validates assets and prepares **dist/** with the TV, phone controller, studio, sprite sheets and attribution files. Upload the contents to a static HTTPS host such as GitHub Pages. Hosted rooms use PeerJS cloud signaling. No deployment happens during a build.
- `npm start` builds into a temporary folder on each launch. Same-size roster PNG replacements update live. Restart for other source edits. Each game can specify a `spriteFolder` under its art folder, defaulting to `cast`.
- `npm run test:browser` runs the local server and Playwright test. Install a browser with `npx playwright install chromium` or set `SOFA_CHROMIUM` to an existing Chromium executable. The test maps the .local hostname in Chromium, compares the actual TV QR pattern with the phone link and exercises ten real PeerJS connections. It also checks failed cover recovery, title artwork, manual code entry, long names, room capacity, locked-room reconnection and fresh rooms. Set `SOFA_PREVIEW` to save screenshots.
- `npm run test:hosted` rebuilds the release and serves it in Chromium at a simulated HTTPS project path. It checks the TV, shelf, title, phone entry and studio recording without publishing or connecting to PeerJS cloud.
- `npm run test:buttons` checks touch, keyboard, release cancellation, distinct menu chimes, mute and reduced motion using the same browser setup.
- `npm run test:core` exercises networking, privacy and ten-seat voting without a browser.
- `npm run test:family` runs one TV and four independent phone contexts across all three games. It plays all four Copycats activities and tests contested seats, duplicate names, private prompts, a gallery upload, sound controls, mid-round reload, results, replay and fresh codes. Set `SOFA_PREVIEW` to a local folder to save screenshots.
- `npm run test:sprites` checks a live portrait swap and restoration against a disposable copy of the source sprites.
- `npm run test:practice` checks a four-controller round, seat restoration, a fresh second game, instrument downloads and TV audio output across all four phases.
- `npm run test:audio` uses Chromium to check studio preview, invalid audio rejection, saved pitch and clip settings, mute and reset.

The browser tests simulate devices. For a game-night check, scan the QR from a physical phone, put it to sleep and reopen the same tab. Verify seat recovery, TV sound, the remote or controller you intend to use, and a new room code on replay.

For a source-only move, omit `node_modules`, `dist` and `test-results`, then run `npm ci`. Keep `CREDITS.txt` and `licenses/` with the project.
