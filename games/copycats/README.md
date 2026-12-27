# Copycats · Operation Second Dinner

## How to play with 4–10 players

One cat already ate and is sneaking back for a second dinner. Everybody answers a secret question. Every phone privately identifies its owner as a regular cat or the copycat. Only the copycat gets a slightly different question.

Run `npm start`, open the TV page and choose **Host a party → Copycats → Play**. Everybody scans the code and picks a cat. The first player to join runs the game from their phone. The TV buttons work too. To try it alone, open the [practice room](http://localhost:3218/practice.html).

| Step | TV | Phones | Moves on |
| --- | --- | --- | --- |
| Rules, once per lobby visit | Four illustrated steps and the scoring | Lobby | When the host is ready |
| Brief | What to do this round, and that one cat has a different question | Look at the TV! | By itself, after enough time to read |
| Answer | One reminder line and who has sent | Your role, your private question and its input | Text 30 s, drawing 60 s, snacks 20 s, meter 15 s |
| Clues | One answer at a time. The question stays secret | Look at the TV! | After the last card |
| Discuss and vote | The question most cats got. “Talk it over, then vote on your phone!” | Who’s the copycat? | 25 seconds or when everyone votes |
| Unmasking | Every suspect sweats behind a question mark for 2 seconds | Look at the TV! | After 3 seconds |
| Result | The copycat, both questions, votes and points | Own points | After 6 seconds |

After round one the next question opens on phones during the brief. The timer starts once the brief ends. The host can add 15 seconds per tap. At zero the TV takes whatever a phone has so far. Somebody with nothing gets a random valid answer or a cartoon sketch, marked Auto after voting. Missing votes abstain. No votes means no points.

The host can press the main button to move on sooner, or **Pause** to stop the clock. The copycat sees the common question for the first time during voting and has to explain their answer. Give the table time to argue. To show the question before the answers instead, put it in the `title` of `clue` in `round.ts`.

A match is four rounds: a text answer, a drawing, two pantry snacks and the Meow Meter. After the final scores, **New game** starts a rematch with fresh questions. Each round picks a random copycat, which can be the same player again.

**Scoring.** Voting for the copycat is worth 2 points, even if the copycat gets away. The copycat is caught only with more votes than every other player. Otherwise, a tie included, the copycat escapes and earns 3. A caught copycat earns nothing.

## When somebody drops out

The TV waits, and a returning phone gets its seat and question back. Once everybody else has answered, the host sees **Go without …** on the TV and on their phone. It appears after 30 seconds offline, or about a minute after the reminder line for a phone that is online but silent, and takes a second tap. The input clock keeps running unless paused.

- A skipped writer gets no card, but may still vote if they are back in time. They are dealt into the next question and keep their points.
- If the skipped writer is the odd cat, or fewer than three answers are left, the TV deals a new pair for the same activity. It never says why. Before phones have shown a question, it always deals again.
- If the odd cat only misses the vote, the round carries on.
- Three cats can go on, two cannot: they would know at once who is odd. Then wait, or return to the lobby. A new match from the lobby still needs four phones that are awake.

The shared rules are in `core/Absence.ts`.

## Editing the cast

The roster in **game.json** is shared by the TV, phones, studio and sprite packer. The character ID connects the art, sound and saved sound settings. The display name can change independently.

| To change Plum | Edit |
| --- | --- |
| Picture | `art/sprites/plum.png` |
| Original join sound | `audio/joins/plum.wav` |
| Name or entrance | The `plum` record in `game.json` |
| Animation movement | `poses.ts` |
| Available reactions and cooldown | `game.ts` |
| Title and lobby behavior | `scenes.tsx`, styled in `menu.scss` |
| Menu and lobby arrangements | `audio/music.ts` |
| Button chimes in the title and lobby | `audio/buttons.ts` |
| Round sounds, including the unmasking | `audio/round.ts` and `audio/ui/` |
| Questions | `prompts.ts` |
| What the TV says before, during and after each activity | `words` and `deal` in `round.ts` |
| Rules screen | `steps` and `scoring` in `game.json` |
| Colors, for the TV and phones | `theme.scss` |
| TV look | `round.scss`, `round/clues.scss`, `round/clock.scss` |
| The unmasking | `round/unmasking.scss` |
| Phone inputs | `phone.scss`, `steps` in `round.ts`, `pantry.tsx` |

Use square PNGs matching the other actors, currently **336 × 336** with transparent backgrounds. A complete new character needs one roster entry, one PNG and one WAV with the same lowercase ID. Leave the roster order stable during a session. Custom sounds set in the studio are local to that browser. Use **Restore original** there to hear a replaced recording.

**Edit one file per cat in `art/sprites/`.** The filename is the stable ID. For example, Oregeno uses `oregano.png` and Pippin uses `pippin.png`. The folder must contain exactly the roster PNGs. The three additional synthesized join cues can be regenerated with `node --import tsx games/copycats/audio/catSounds.ts`.

Open [the live cast grid](http://localhost:3218/grid.html?game=copycats) with `npm start` running or select **View cast grid** in the sound studio. Saving a same-sized replacement updates open TV, controller, studio and grid pages. An incomplete or invalid PNG leaves the last valid grid on screen. Fix the file and save again. Restart the preview after changing roster IDs, order, dimensions or other source files.

For a static site, rebuild and publish the contents of `dist/`. Open `grid.html?game=copycats` on the site to see its current labeled grid. The build changes asset URL versions whenever art or layout changes. Screenshots in `test-results/` capture a particular test run.

## Adding questions

Rounds rotate through text, drawing, snack and meter. Each activity has its own deck in `prompts.ts`, shuffled when the TV page loads. A deck deals every pair before any pair returns, and a rematch carries on where it left off. Reloading the TV shuffles again.

To add questions, append a pair to the right list. Either side may become the odd question, so both must work with the same controls and share believable answers. Try to name three answers that suit both. If you cannot, the odd one out is too easy to spot. If every answer suits both, there is nothing to argue about. Keep each question under 57 characters and end it with a full stop or a question mark.

Instructions belong on the TV, in `words` in `round.ts`. Phones show the role in a matching ticket above the question and its input. Never let a TV line hint at who is odd or quote the odd question before the result.

The TV validates submissions against the current activity. Typing, drawing and voting are the shared steps in `core/steps/`. Snack and meter controls live in `pantry.tsx`.

## Checking a change

- `npx tsx --test tests/copycats.test.ts` checks question length, duplicates, dealing, scoring and secrecy.
- `SOFA_GAME=copycats npx tsx tests/family.ts` plays a full match with a TV and four phones.
- `SOFA_GAME=copycats npx tsx tests/tenplayers.ts` looks for clipped TV cards at small and full tables.

## The unmasking

`audio/ui/caught.mp3` and `escaped.mp3` contain two seconds of tiptoeing before the hit. That moment is `unmask` in `audio/round.ts` and `--unmask` in `round/unmasking.scss`. Change them together, and keep them below the three seconds of `suspense` in `core/StepShow.ts` after which phones get the result. The café band ducks during the wait. If the host skips the wait, the answer shows at once. With **Less motion** or the system reduced-motion setting, the TV also shows the answer at once and plays a short hiss or meow instead.

## Character sheet

The build creates `games/copycats/art/cast.webp`. The TV and phones use it as a background picture. `<Portrait game={game} actor={0}/>` from `core/menu/parts.tsx` draws one cat.

The title screen uses the illustration made from **art/menu/** by the build. Its three buttons are real ones. Edit their labels, icons and actions in `scenes.tsx`, and their places in `menu.scss`. The old button PNGs are reference art only. The lamps, paw prints and dishes behind the lobby are in `Cafe.tsx`. The eyes, the tracks and the cat behind them, and behind every round, are in `backdrop.tsx`. The shelf uses its own `art/cover.png`.

Only the individual sprites and roster are inputs to the sheet. The standalone title illustration and box cover are separate compositions.
