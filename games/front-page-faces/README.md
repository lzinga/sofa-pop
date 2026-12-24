# Front Page Faces

## How to play with 3–10 players

Run `npm start` from the repository root after `npm ci`. Open the [playtest](http://localhost:3218/?playtest) or [practice room](http://localhost:3218/practice.html). Choose **Host a party → Front Page Faces → Play**. Pick a character on each phone and choose **Start round** on the TV.

1. Everyone reads the same silly headline. Make the funniest reaction you can.
2. Choose an emoji, **Take selfie** or **Gallery**. Check the preview and press **Send to TV**. Only share photos everyone pictured is happy to show. Camera availability depends on the device.
3. Choose **Reveal entries** on the TV once everyone has sent a reaction. Vote for someone else's funniest front page on each phone.
4. Choose **Show results**. The most votes wins and tied leaders share the spotlight. **Play again** moves to the next headline.

## Development and checks

- Edit headlines and emoji choices in [round.ts](round.ts). The same file handles the phone composer, image validation and TV cards. Change the title help in [scenes.ts](scenes.ts) if the rules change.
- Keep the original file on the phone. The composer center-crops and re-encodes a 240 × 240 JPEG, then validates the data URL against a 32 KiB character limit. The TV validates again. Keep photos out of logs, browser storage, fixtures and screenshots.
- Run `npm run test:family` from the root. It uses a game illustration as the gallery fixture. Also check changing a selection before sending, an unsupported file, the emoji fallback and replay with a new headline.
