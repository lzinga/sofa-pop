# Sofa Pop developer handoff

This repository is a standalone Phaser and TypeScript party game. The TV owns each room. Phones receive private prompts and send actions. The three games are playable prototypes. The default shelf opens the earlier lobby preview, so use **Playtest all three games** to reach rounds.

## First run

1. Use a current Node.js LTS and run `npm ci`, then `npm start` at the repository root. Keep the server running. Restart it after code changes.
2. Open [practice](http://localhost:3218/practice.html) for one TV and four virtual controllers. Choose **Host a party → game → Play** and select a separate character per panel. Practice uses browser message channels. All prompts are visible to the person at the monitor.
3. For actual networking, open [playtest](http://localhost:3218/?playtest) on the TV and scan the QR using phones on the same Wi-Fi. On a single computer, use separate [phone tabs](http://localhost:3218/phone.html) and the TV room code. End the game before switching titles. Each title gets a new room.

Read the game guide before editing its rules.

| Guide | What to exercise |
| --- | --- |
| [Copycats](games/copycats/README.md) | Four activity types, private alternate prompt, catch and escape |
| [Front Page Faces](games/front-page-faces/README.md) | Photo crop, emoji fallback and voting |
| [Noise Complaint](games/noise-complaint/README.md) | Required sound, playback and voting |

## Where to work

- Keep the engine reusable. Shared TV flow lives in `core/LobbyScene.ts`, `core/RoundState.ts` and `core/RoundScreen.ts`. The round contract is in `core/round.ts`. The phone shell lives in `src/phone.ts` and `src/phoneRound.ts`.
- Keep game rules, prompts, character art and sounds inside each game folder. Read `game.json`, `game.ts`, `scenes.ts` and `round.ts` together. Front Page Faces and Noise Complaint share `src/quickGame.ts`. Use stable character IDs. Change individual sprites and let the build pack the sheets.
- Run `npm run register` after game registration changes. It writes `src/catalog.ts`, `src/scenes.ts` and `src/tracks.ts`. Keep Phaser out of phone imports.
- Keep private actions scoped to each seat. Validate on the TV, preserve accepted answers through reconnects and never show numeric network addresses in the UI or QR links. Use synthetic fixtures for tests. Keep personal media, local paths, logs and secrets out of Git.

## Verification and deployment

Run `npm run build` and `npm run test:core`. Install Chromium with `npx playwright install chromium` or set `SOFA_CHROMIUM` to a local executable. Run `npm run test:practice` for one round and `npm run test:family` for the full three-game flow. Use `npm run test:browser` for ten PeerJS seats and `npm run test:hosted` for simulated static hosting. Browser simulation does not establish physical Wi-Fi discovery, phone camera behavior or public signaling availability.

For static hosting, publish only the contents of `dist/` on HTTPS. Keep its license files. See the [README](README.md) for all test commands and controls.
