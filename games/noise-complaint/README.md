# Noise Complaint

A party game for 3 to 10 players. Everyone answers the same silly prompt in four noises and has to sneak in a secret sound. The TV performs every story, then the room votes for its favourite.

## Play it

Run `npm ci` once, then `npm start` in the repository root. Open the TV page, choose **Noise Complaint → Play** and join with one phone each. The first player to join can run the game from their phone, and the TV buttons work too. For a try-out on one computer, use the [practice room](http://localhost:3218/practice.html).

A game is four rounds. Instructions appear on the TV only. Phones show the prompt, the secret sound and the controls.

| Step | TV | Phones |
| --- | --- | --- |
| Get ready | The prompt, very big, and what to do | "Look at the TV!" |
| Create | The prompt, who has sent and a one-line reminder | Four beats, eight sound pads, **Preview**, **Surprise me** and **Send story** |
| The show | The prompt stays on top while every story plays by itself, one sound at a time, about six seconds each. The last sound keeps everybody waiting 0.7 seconds longer | "Look at the TV!" |
| Vote | A question about the prompt over all stories, each with **Play story** for a replay | One vote, never for yourself |
| Results | A short drumroll, votes and points, then the winning story once more | Your points |

- Each round judges the prompt another way: the funniest take, the best surprise ending, the most drama, then whoever nailed it. It changes only the vote question. Any story with the secret sound counts.
- With tied stories there is no encore. With more than six players there is none either, so the round does not drag. **Next round** skips it.
- Tap a beat, then a pad. The pad plays its sound, fills that beat and selects the next one.
- A story already contains the secret sound when it is dealt. If a player replaces it, the send button asks for it back. Sounds may repeat.
- Voting opens after the last story. The host can skip the rest of the show with **Start voting**, and **Pause** waits after the current story.
- The host can add 15 seconds at a time. After 45 seconds the TV uses your latest mix if valid, otherwise it fills in a story with your secret sound. Only the four pad indices travel as a draft. Voting lasts up to 25 seconds. Missed votes abstain. No votes means no points. Results last six seconds including the encore.

**Scoring:** 1 point for each vote, plus 1 for the top story. Tied top stories all get the extra point.

## Add or change content

[sounds.ts](sounds.ts) holds the table of sounds and the list of prompts (`scenes`). Clips are in `audio/ui/<id>.mp3`.

- **Prompt:** add a line to `scenes`. Keep it under 50 characters, kid-safe and easy to answer in noises. The vote question puts it in quotes. No prompt returns until all have been used.
- **Swap a clip:** replace its mp3. Keep it mono, trimmed, at most about 1.2 seconds, under 20 KB and as loud as the others. Use CC0, public domain or CC BY recordings and update the root `CREDITS.txt`.
- **Add or remove a sound:** change the table row and the clip together. Names need at least two words, at most 24 characters and no word over eight letters, so they fit a small phone. Ids, names and icons are unique. The tests also expect at least 140 sounds, with 20 or more of each kind. Rows in the lists marked `true` are the weird ones.
- **Host lines:** the brief, reminder and story introductions are in [round.ts](round.ts). Each round's goal, vote question and drumroll sit together in `twists`. The rules shown before the first round are in [game.json](game.json).

Each round deals eight sounds: three weird and five classic, with at least two animals, two people and two things. No sound repeats within a match, and each list is used up before its sounds come back. The beat follows the clock, so a very short clip never hurries a story.

## How it works

- The round's `variant` is the shared palette: eight sound ids joined with dots. It reaches every phone and TV card. The private prompt is the TV prompt, a line break and the pad number of that player's secret sound. With more than eight players, some secrets are shared.
- An entry is four pad numbers from 0 to 7. `validStory` runs on the TV and requires the secret pad.
- [round.ts](round.ts) draws the phone composer, the TV card and the full-screen show. [player.ts](player.ts) loads clips and plays one story at a time. Both run on phones, so keep Tone and Phaser out of them.
- **Use menus instead** is a keyboard and screen reader version of the beats. It is invisible until it gets the keyboard focus. Browser tests rely on it.
- [audio/music.ts](audio/music.ts) nearly stops during writing and voting, and dips further while a story plays.
- [audio/round.ts](audio/round.ts) and [audio/buttons.ts](audio/buttons.ts) reuse some clips on the TV.

## Checks

```
npm run check
npx tsx --test tests/noise.test.ts
SOFA_GAME=noise-complaint npm run test:family
SOFA_GAME=noise-complaint npm run test:ten
```

`test:family` plays full rounds with a TV and four simulated phones. `test:ten` checks every TV screen with 3, 5 and 10 players. Listen by hand on a real TV: every story is audible, the music dips and returns, a second replay stops the first, and TV mute works.
