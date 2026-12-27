# Noise Complaint

A party game for 3 to 10 players. Everyone answers the same silly prompt using three different sounds from their own set of eight. The TV performs every story, then the room votes for its favourite.

## Play it

Run `npm ci` once, then `npm start` in the repository root. Open the TV page, choose **Noise Complaint → Play** and join with one phone each. The first player to join can run the game from their phone, and the TV buttons work too. For a try-out on one computer, use the [practice room](http://localhost:3218/practice.html).

A game is four rounds. Instructions appear on the TV only. Phones show the prompt, eight personal sound pads and three empty beats.

| Step | TV | Phones |
| --- | --- | --- |
| Get ready | The prompt, very big, and what to do | "Look at the TV!" |
| Create | The prompt and who is still thinking. Three sealed speakers land on a card the moment its story is in, without giving it away | Three empty beats, eight sound pads, **Surprise me** and **Send story** |
| The show | The prompt stays on top while every story plays by itself, one sound at a time, about four seconds each. You hear the sounds and see their waveforms, but neither their names nor whose story it is. The last sound keeps everybody waiting 0.7 seconds longer | "Look at the TV!" |
| Vote | A question about the prompt over all stories, each with **Play story** for a replay. Cards are called Story 1, Story 2 and so on. The makers and the names of the sounds stay secret | Story 1, Story 2 and so on. One vote, never for yourself |
| Results | A short drumroll, whose story was whose, the names of all sounds, votes and points, then the winning story once more | Your points |

- Each round judges the prompt another way: the funniest take, the best surprise ending, the most drama, then whoever nailed it. It changes only the vote question. Any three distinct sounds count.
- With tied stories there is no encore. With more than six players there is none either, so the round does not drag. **Next round** skips it.
- Tap a beat, then a pad. Choose by name alone. The phone silently fills that beat and selects the next one. Everyone hears the story for the first time together on TV.
- Start with three empty beats. Tap a filled beat to edit it. A small number on a pad shows its current beat. Choosing a sound already in use swaps beats. **Surprise me** fills all three at random. **Send story** becomes available once all three beats are filled.
- Voting opens after the last story. The host can skip the rest of the show with **Start voting**, and **Pause** waits after the current story.
- The host can add 15 seconds at a time. After 45 seconds the TV keeps your chosen beats and fills any empty slots with unused sounds. A phone that reloads gets its beats back. Voting lasts up to 25 seconds. Missed votes abstain. No votes means no points. Results last six seconds including the encore.

**Scoring:** 1 point for each vote, plus 1 for the top story. Tied top stories all get the extra point.

## Add or change content

[sounds.ts](sounds.ts) holds the table of sounds and the list of prompts (`scenes`). Clips are in `audio/ui/<id>.mp3`.

- **Prompt:** add a line to `scenes`. Keep it under 50 characters, kid-safe and easy to answer in noises. The vote question puts it in quotes. No prompt returns until all have been used.
- **Swap a clip:** replace its mp3. Keep it mono, trimmed, at most about 1.2 seconds, under 20 KB and as loud as the others. Use CC0, public domain or CC BY recordings and update the root `CREDITS.txt`.
- **Add or remove a sound:** change the table row and the clip together. Names need at least two words, at most 24 characters and no word over eight letters, so they fit a small phone. Ids and names are unique. The tests also expect at least 140 sounds, with at least 20 classic and 10 weird clips per kind. Rows in the lists marked `true` are the weird ones.
- **Host lines:** the brief, reminder and story introductions are in [round.ts](round.ts) and [story.tsx](story.tsx). Each round's goal, vote question and drumroll sit together in `twists`. The rules shown before the first round are in [game.json](game.json).

Each player gets a personal set of eight sounds each round. Three are weird and five are classic. Each set includes at least two animals, two people and two things. No two players share a sound within a round, even at a ten-player table. Each deck runs through all its clips before reshuffling. The beat follows the clock, so a very short clip never hurries a story.

## How it works

- Each phone gets the scene and the ids of its own eight sounds. A story is three of those ids. The TV refuses any other sound.
- [round.ts](round.ts) has the rules. [story.tsx](story.tsx) is the step: the phone, the TV card and its performance. [round/](round) holds the TV styles by part. [player.ts](player.ts) loads clips and plays one story at a time. Only the TV loads and plays clips. Keep the phone composer silent, including random picks and swaps.
- There are no emoji in this game, and a test keeps it so. [player.ts](player.ts) measures each recording, and [story.tsx](story.tsx) draws it as a waveform. During the show the same loudness drives the speaker, the bars and the player's character through `--loud`. The motion is in [round/show.scss](round/show.scss) and [round/sent.scss](round/sent.scss). Once the votes are in, animals are orange, people pink and things blue. Before that the TV shows neither names nor colors.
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
