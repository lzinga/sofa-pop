# Front Page Faces

Everyone gets the same "Your face when…" moment. Pick a face, bend it out of shape on your phone, and see whose lands on the front page.

## How to play with 3 to 10 players

Run `npm start` from the repository root after `npm ci`, then open the TV page or the [practice room](http://localhost:3218/practice.html). Choose **Host a party → Front Page Faces → Play** and pick a character on each phone. The first player to join runs the game from their phone. The TV buttons work too.

1. The TV shows the prompt and the instructions. Phones wait.
2. Each phone shows the prompt with **Take selfie**, **Gallery**, eight cartoon portraits and twelve emoji. Choosing one opens the editor.
3. Edit the picture, add a quote of up to 40 characters if you like (🎲 suggests one), and press **Send to TV**. An untouched picture is fine too. There is no time limit. After 150 seconds the TV mentions who is still busy.
4. Rolled-up papers land on the TV and open one at a time in the middle of the screen. Then everybody votes on their phone, but not for themselves.
5. Each vote is worth 1 point and the top front page earns 1 more. Tied leaders all get the bonus.
   A single winner, or two that tie, then fills the TV once more before the countdown to the next round.
6. A match has four rounds. In the last one, players can also rework a face they sent earlier in the match.

All instructions are on the TV: `steps` in [game.json](game.json), and `brief` and `coach` in [round.ts](round.ts). Phones show only the prompt and the input.

## When somebody drops out

The TV waits. Once everybody else is done, the host gets a **Go without …** button after 30 seconds offline, or about a minute after the reminder for a silent phone. A skipped player has no page this round, may still vote if they are back in time, keeps their points and is dealt into the next prompt. With only two pages and nobody else to judge, there is no vote: both win and get 2 points each, as if they had voted for each other. The shared rules are in `core/Absence.ts`.

## The editor

| Tool | What it does |
| --- | --- |
| Smudge | Pushes the picture along with the finger |
| Grow, Shrink, Swirl | Work on a tap and keep going while the finger stays down |
| Draw | Seven colours |
| Stickers | Drop onto the face. Drag to move, the green handle turns and resizes, the red one removes. Tap an empty spot for another |
| Magic | Big Head, Bug Eyes, Squish and Funhouse in one tap |
| Undo | Up to 14 steps |
| 🖼️ and 🔄 | Choose another picture, or start over |

Brushes come in two sizes. Loose stickers become part of the picture as soon as another tool changes it.

## Where things live

| File | Contents |
| --- | --- |
| [prompts.ts](prompts.ts) | The prompts. Add one line of up to 64 characters that a face can answer |
| [portraits.ts](portraits.ts) | The cartoon portraits, drawn in code. Keep the eyes at 180 and 300 by 215, where Bug Eyes and the stickers expect them |
| [stickers.ts](stickers.ts) | The stickers, each with its size and first position |
| [warp.ts](warp.ts) | The warp maths, without any page or canvas |
| [editor.ts](editor.ts) | Canvas, toolbar, touches and undo |
| [picture.ts](picture.ts) | Opening photos, making the JPEG and checking it |
| [round.ts](round.ts) | Rules, newspaper names and their small print, ready-made quotes, the phone screens and the TV cards |
| [round.css](round.css), [phone.css](phone.css) | TV and phone styles |
| [audio/](audio) | Music, round effects and button sounds. Clips are in `audio/ui/` |

Phone styles of all games share one sheet, so check that a new class name is not used by another game.

## Pictures and privacy

- Photos are opened and edited on the phone. Only the finished 480 × 480 picture is sent, as a new JPEG without the original's metadata.
- A picture is at most 60 KiB of text, so that it fits a 65,536-character entry together with its quote. The phone lowers the JPEG quality until it fits. The TV checks format, size and dimensions again.
- Earlier faces stay in the page's memory for the last round. A reload, another room or a new match clears them.
- The TV page also remembers this match's pictures. When a player reworks an earlier face, its full page shows a small BEFORE picture beside the new one. The phone only sends the round number, such as `2|`, and the TV looks up that player's own picture. A new match or a reload clears them.
- Quotes follow the player name rules: tidy spaces, no control characters and no network addresses. Render them with `textContent` only.
- Android can close the whole browser while the camera app is open. Chrome then says "Unable to complete previous operation due to low memory" and loads the page again. No page can prevent that or get the photo back: Chrome keeps it in its own folder, so it may not be in the gallery either. The editor gives up its undo list before the camera opens, and a note in `localStorage` (never the photo) brings the player back to the same question with Gallery first. Taking the selfie in the camera app and choosing it from Gallery avoids the problem.
- Keep `Take selfie` and `Gallery` as separate inputs. Newer Android versions offer no camera without `capture`.
- Phones load the page over plain HTTP, so selfies use the file input's camera, not `getUserMedia`.
- Decode photos through an image drawn onto the small canvas. `image.decode()` and `createImageBitmap`, even with resize options, peaked higher in desktop Chromium.
- Keep photos out of logs, browser storage, fixtures and screenshots.

## Checks

- `npx tsx --test tests/front-page.test.ts` covers entries, quotes, prompts and the warp maths.
- `npx tsx tests/photo-editor.ts` drives the editor with touches on a simulated phone, opens rotated and very large photos, then sends pictures from ten phones at once. `SOFA_PART=editor` or `SOFA_PART=ten` runs one half. `SOFA_PREVIEW` names a folder for screenshots.
- `SOFA_GAME=front-page-faces npm run test:family` plays a round with a TV and four phones.
- `SOFA_GAME=front-page-faces npm run test:ten` checks that the TV fits 3, 5 and 10 players.
- By hand, try a selfie on a real iPhone and a real Android phone.
