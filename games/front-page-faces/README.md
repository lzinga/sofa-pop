# Front Page Faces

Everyone gets the same "Your face when…" moment. Pick a face, bend it out of shape on your phone, and see whose lands on the front page.

## How to play with 3 to 10 players

Run `npm start` from the repository root after `npm ci`, then open the TV page or the [practice room](http://localhost:3218/practice.html). Choose **Host a party → Front Page Faces → Play** and pick a character on each phone. The first player to join runs the game from their phone. The TV buttons work too.

1. The TV shows the prompt and the instructions. From round two you can start editing during the instructions.
2. Each phone shows the prompt with **Take selfie**, **Gallery**, eight cartoon portraits and twelve emoji. Camera and gallery pictures first open in the crop view. Drag to frame your face, pinch or use the zoom slider, then tap **Decorate**. Tap **Crop** later to reframe without moving the decorations.
3. You have 90 seconds to edit the picture, add an optional quote of up to 40 characters and press **Send to TV**. Ask the host for extra time if you need it. When time runs out, an unfinished entry becomes a random emoji. Your unsent picture and caption stay private.
4. Rolled-up papers land on the TV and open one at a time in shuffled order. Vote for another player’s edition within 25 seconds.
5. Each vote is worth 1 point and the top front page earns 1 more. Tied leaders all get the bonus.
   Nobody is told whose edition is whose before that. Names and avatars return after voting. A single winner takes an encore during the six-second result. No votes means no points.
6. A match has four rounds. In the last one, players can also rework a face they sent earlier in the match.
7. After the final scores the TV turns the pages of a closing newspaper: every winning picture with a made-up story, then a silly job for everybody. **Next page** turns them faster.

All instructions are on the TV: `steps` in [game.json](game.json), and `brief` and `coach` in [round.ts](round.ts). Phones show only the prompt and the input.

## When somebody drops out

Reconnect in the same tab if possible. The TV keeps accepted entries. Reloading the phone loses unfinished work and previous pictures on that device. See `core/Absence.ts` and `core/StepRound.ts` for handling missing players and time limits.

## The editor

| Tool | What it does |
| --- | --- |
| Crop | Drag or use arrow keys on the picture. Zoom 1× to 4× with two fingers or the slider. Reset restores the centre crop. Send directly or tap Decorate. |
| Smudge | Pushes the picture along with the finger |
| Grow, Shrink, Swirl | Work on a tap and keep going while the finger stays down |
| Draw | Seven colours |
| Stickers | Drop onto the face. Drag to move, the green handle turns and resizes, the red one removes. Tap an empty spot for another |
| Magic | Big Head, Bug Eyes, Squish and Funhouse in one tap |
| Undo | Up to 5 steps for camera and gallery photos, 14 for built-in or reworked faces |
| 🖼️ and 🔄 | Choose another picture, or start over |

Brushes come in two sizes. Fresh photos keep drawings and stickers above the photo in fixed screen positions. The photo and its warps stay behind them. For built-in and earlier faces, loose stickers become part of the picture as soon as another tool changes it.

## Where things live

| File | Contents |
| --- | --- |
| [crop.ts](crop.ts) | Pinch, pan, zoom, keyboard movement and reset. A local preview up to 1024 pixels on its longest edge lets the frame move across the entire photo. Only the final square leaves the phone. |
| [prompts.ts](prompts.ts) | The prompts. Add one line of up to 64 characters that a face can answer |
| [portraits.ts](portraits.ts) | The cartoon portraits, drawn in code. Keep the eyes at 180 and 300 by 215, where Bug Eyes and the stickers expect them |
| [stickers.ts](stickers.ts) | The stickers, each with its size and first position |
| [warp.ts](warp.ts) | The warp maths, without any page or canvas |
| [editor.ts](editor.ts) | Canvas, toolbar, touches and undo |
| [picture.ts](picture.ts) | Opening photos, making the JPEG and checking it |
| [round.ts](round.ts) | The rules: which steps a round has and what the TV says |
| [face.tsx](face.tsx) | The step for making a face, with the newspaper on the TV |
| [credits.tsx](credits.tsx), [articles.ts](articles.ts) | The closing newspaper, its stories and jobs. They joke about the event, never about how somebody looks |
| [studio.ts](studio.ts) | The phone screens around the editor |
| [entry.ts](entry.ts) | What a phone sends and when it is valid |
| [papers.ts](papers.ts), [quote.ts](quote.ts) | Newspaper names, their small print and ready-made quotes |
| [round.scss](round.scss), [phone.scss](phone.scss) | TV and phone styles, with the rest in `round/` and `phone/`. [theme.scss](theme.scss) has the colors they share |
| [audio/](audio) | Music, round effects and button sounds. Clips are in `audio/ui/` |

## Pictures and privacy

- Photos are opened and edited on the phone. Only the finished 480 × 480 picture is sent, as a new JPEG without the original's metadata.
- A picture is at most 60 KiB of text, so that it fits a 65,536-character answer together with its quote. The phone lowers the JPEG quality until it fits. The TV checks format, size and dimensions again.
- Earlier faces stay in the page's memory for the last round. A reload, another room or a new match clears them.
- The TV page also remembers this match's pictures. When a player reworks an earlier face, its full page shows a small BEFORE picture beside the new one. The phone includes the round number as `from`, and the TV looks up that player's own picture by seat. Use the shuffled position for edition labels. The game’s `cleanup()` hook clears both albums when the match or room ends. The TV keeps the winning pictures for the closing newspaper and drops them with the next match or the lobby.
- Quotes follow the player name rules: tidy spaces, no control characters and no network addresses. Render them as text only, never as HTML.
- Android can close the whole browser while the camera app is open. Chrome then says "Unable to complete previous operation due to low memory" and loads the page again. No page can prevent that or get the photo back: Chrome keeps it in its own folder, so it may not be in the gallery either. The editor gives up its undo list before the camera opens, and a note in `localStorage` (never the photo) brings the player back to the same question with Gallery first. Taking the selfie in the camera app and choosing it from Gallery avoids the problem.
- Keep `Take selfie` and `Gallery` as separate inputs. Newer Android versions offer no camera without `capture`.
- On HTTPS, **Take selfie** requests video only at a preferred 640 × 480, with no microphone. This keeps the browser in the foreground. Capture, cancel, backgrounding and leaving the editor stop the stream. If permission is denied, choose Gallery or a built-in face. Local HTTP and browsers without camera streaming use the file picker.
- Decode photos through an image drawn onto the small canvas. `image.decode()` and `createImageBitmap`, even with resize options, peaked higher in desktop Chromium.
- Keep photos out of logs, browser storage, fixtures and screenshots.

## Checks

- `npx tsx --test tests/front-page.test.ts` covers answers, quotes, prompts and the warp maths.
- `npx tsx tests/photo-editor.ts` drives the editor with touches on a simulated phone, opens rotated and very large photos, then sends pictures from ten phones at once. `SOFA_PART=editor` or `SOFA_PART=ten` runs one half. `SOFA_PREVIEW` names a folder for screenshots.
- `SOFA_GAME=front-page-faces npm run test:family` plays a round with a TV and four phones.
- `SOFA_GAME=front-page-faces npm run test:ten` checks that the TV fits 3, 5 and 10 players.
- By hand, try a selfie on a real iPhone and a real Android phone.
