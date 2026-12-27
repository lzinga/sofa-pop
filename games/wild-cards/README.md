# Wild Cards

Flip deals private questions to 3–10 players. The TV shows anonymous answers, and the phones collect votes.

The deck has 120 pairs, including 20 questions that use a player’s name. The TV remembers which ones it has used, also on another evening, and none returns before all of them have been played.

## Try it

Run `npm start` from the pack root and open [the practice room](http://localhost:3218/practice.html). Choose **Host a party → Wild Cards → Play**. Pick different cards on at least three phones. The first player starts the game. On a real game night, use the TV's QR code and separate phones.

1. **Open Mic** gives everyone 60 seconds for two short answers. Each question has two writers. Use the hint if stuck, edit either answer, then send both together. Each matchup gives everyone else 12 seconds to vote. Authors appear with the tally.
2. **The Flip** starts with fresh questions. After each vote Flip swaps in a surprise question and keeps both answers in place. Vote again. The authors and both tallies appear together.
3. **The Big One** gives everyone the same prompt and 35 seconds to write. The whole room has 25 seconds to vote for someone else. The TV shows round scores and the final podium.

Each Open Mic matchup divides 100 points by vote share. In The Flip, each of the two questions divides 50. The finale divides 200. Round totals are rounded to the nearest integer. Missed votes contribute nothing. With zero votes the pool is worth zero. If somebody leaves without sending anything, Flip writes their cards and the round goes on.

The host can add 15 seconds repeatedly. The latest private draft received by the TV survives a phone reload. At timeout, Flip saves typed answers and fills empty slots with a rescue answer. Nothing is saved after the room closes.

## Development

- Edit `prompts.ts` to add a question, a surprise second question and a hint. Both questions should accept the same kind of answer. Use `{name}` for a player in the first question.
- `round.tsx` pairs adjacent writers in a shuffled ring, deals prompts, places one step per vote and scores them. `cards.tsx` is the writing step with two cards. Votes use `core/steps/ballot.ts`, which sends the position of an option, so phones never learn the authors.
- `round.scss` and `phone.scss` style the two displays with the colors in `theme.scss`. `roster.ts` and `audio/cues.ts` supply cast and effects. The Sound Studio lists **Aces Up!** (title) and **Double Take** (table). The second track thins out during writing, builds as answers arrive and brings back the trumpet for results. Both use the pack’s existing samples.

## TV sound

The TV uses the shared recorded lobby host and an installed English browser voice for the scripted lines in `audio/announcer.json`. With no local English voice, the game continues with the on-screen instructions, music and effects. The announcer never reads player names or answers. Use **Settings → Announcer** to turn speech off.

## Testing

- Run `npm run test:rules` for pairing, privacy, deadlines and scoring. Run `npm run test:wild` for a complete match in Chromium with four practice phones. Set `SOFA_PEER=1` to use four independent browser contexts and check draft recovery after the first phone reloads.
