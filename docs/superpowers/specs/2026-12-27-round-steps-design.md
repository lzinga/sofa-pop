# Reusable round steps

## Intent

Make it easy to add games with their own rules. Today every round is write, then vote, then score, so games such as trivia or "guess the drawing" do not fit. A game should list the steps of a round, supply its own rules and scoring, and leave timers, reconnects and host controls to the engine.

Generic steps live in `core/steps/` so that any game can use them.

## Goals

- A round is any sequence of steps. Voting is optional.
- Steps can be reused, adjusted in part, or written from scratch by one game.
- Secrets stay on the TV. A phone receives only the prompt for its own seat.
- Answers are typed for the game's scoring code.
- One new game, built on steps, proves the design.
- Shared tests cover every step and every step-based game without naming games.

## Non-goals

- The `npm run new-game` command. It gets its own design once this game exists to copy from.
- Changes to real-time `live` games.
- Moving the four current games to steps. They follow one at a time: Copycats, Wild Cards, then the other two. The old round system goes once the last has moved.
- Loading games on demand.

## Anti-goals

- The four current games must not play, look or sound different.
- No game IDs or game-specific words in `core/`.
- No base `Game` class that rules inherit from.

## Constraints

- Phones must not import Phaser or Tone. Files in `core/steps/` run on both TV and phone, so they use plain DOM only.
- The TV validates every answer. An answer is at most 65,536 characters once serialized, as today.
- All instructions stay on the TV. Phones show the question, input and countdown.
- 3 to 10 players on small phones, with a TV remote for the main buttons.

## Approaches

1. **Base class per kind of game.** Simple at first. A game that guesses and votes would need two parents, and one class would mix phone and TV code.
2. **More optional fields on `RoundRules`.** Smallest change. Each unusual game adds another special case, as `ballots` did.
3. **Steps.** Mix, reorder or replace parts. Needs the most engine work first. **Picked by the owner**, with generic steps in their own core folder.

Inheritance stays for TV scenes, which are already Phaser classes.

## Where things go

```text
core/steps/
  step.ts      the Step contract, defineRound, helpers
  text.ts      short typed answer
  choice.ts    pick one of several options
  draw.ts      drawing pad, moved from games/copycats/draw.ts
  vote.ts      pick a player's entry, never your own
games/<id>/
  round.ts     the game's rules and scoring
  <name>.ts    steps only this game needs
```

A step belongs in `core/steps/` when it meets all three rules:

1. It names no game, character or theme. Wording and styling hooks come in as options.
2. It imports nothing from `games/` or `src/`.
3. It passes the shared step tests.

Otherwise it stays in the game's folder. Moving it later should only change an import. The Front Page Faces photo editor is an example of a step that would stay with its game. A number step is added when a game needs one.

Copycats imports the moved drawing code and keeps working unchanged. Most new games will be made with Claude, so types and build errors should be strict, and `AGENTS.md` explains how to add a step and a game.

## The step contract

```ts
interface Step<Prompt, Answer> {
  seconds: number
  valid(answer: unknown, prompt: Prompt): answer is Answer   // runs on the TV
  timeout?(prompt: Prompt): Answer                           // omit to leave no answer
  phone(root, prompt: Prompt, submit, draft): void | (() => void)
  card(root: HTMLElement, answer: Answer): void              // one player's answer on the TV
}
```

Prompts and answers are plain JSON values. A phone may send drafts. The TV keeps the latest one and uses it at the deadline if it is valid, so a half-finished drawing is never thrown away.

`step.ask(prompt, options)` places a step in a round. The same step can be placed many times, so answers belong to the placement, not the step.

- `prompt`: one value for everybody, or a function of the seat and the round so far. It is evaluated on the TV when the step opens.
- `who`: the seats that act. Everybody by default. Others see "Look at the TV!". A step with nobody to act is passed over.
- `title` and `coach`: the heading and the instruction on the TV.
- `check`: a TV-only check that returns a short message for the player, for rules that must not reach the phone, such as "that is the real answer".
- `show`: draws the TV content while people answer. Without it the TV shows each player and whether they have sent. With it, phones wait two seconds so that everybody looks up first.
- `reveal`: draws the TV content after the step closes, before the next one opens.

`defineRound({steps, deal, rounds?, fewest?})` declares all steps by name, because the phone finds the right controls by that name. `rounds(players)` sets the match length. `deal({players, names, turn})` runs only on the TV and returns `title`, `brief`, optional `recap`, `play`, optional `gallery` (a placement whose cards decorate the round result), `score(seat, round)` and `result(round)`. The round object offers `answers(placement)`, a typed map by seat, `mostVoted(placement)`, which is undefined on a tie or without votes, and `card(root, placement, seat)`.

## How a round runs

Brief, then each step in order, then the result, then final scores after the last round.

- A step ends when everybody in `who` has answered, or at the deadline. The host can pause, add 15 seconds or skip a reveal, as today.
- At the deadline, a valid draft counts, then `timeout`, and otherwise the seat has no answer. Scoring must cope with that.
- Scores are whatever `score` returns, with no "no votes means zero" rule. Scoring runs on the TV.
- The host may go on without missing players under the current timing rules in `core/Absence.ts`. They are not waited for in the remaining steps until they are back online, and their earlier answers stay in the round.
- A phone that reconnects gets the current step, or its "sent" state.
- An answer names the round and step it is for. The TV refuses late, repeated, out-of-turn or invalid answers.

## Fitting it into the engine

- `LobbyGame` gains `play`, next to `round` and `live`. Current games keep `round` and its rules. A separate field keeps the old and new contracts from leaking into each other while games move over.
- `RoundState` and the new `StepRound` share an abstract `Round` base holding the clock, absent seats and match results. `Room`, `Match` and `Absence` use only that.
- `core/RoundScreen.ts` keeps what every match needs: rules, brief, host controls, countdown, missing players, final scores. The write, vote and result screens move to `core/VoteShow.ts`. `core/StepShow.ts` shows step rounds.
- The phone view gains the step name, its position and the seat's prompt. `src/phoneRound.ts` mounts the step's controls and keeps doing timers, errors and the sent state.

## The first game: Sketchy Business

Everybody secretly draws a silly phrase at the same time. Then the group goes through the drawings one by one: everyone else writes a fake title, then tries to pick the real one.

- 3 to 8 players, comfortable from about age 8.
- Draw for 75 seconds. For each drawing: 40 seconds to write a fake title, 25 to pick.
- 2 points for picking the real title. 1 point for each person who picks your fake. The artist gets 1 point for each person who picks the real title.
- 3 rounds with 3 or 4 players, 2 with 5 or 6, 1 with 7 or 8. About ten minutes.
- Prompts are short silly phrases such as "a nervous penguin at the dentist", in simple words. At least 60. Each has decoy titles that fill the list up to four fakes when few players wrote one.
- A fake that matches the real title is refused with a friendly message. Identical fakes become one choice, and every author is credited. Nobody is offered their own fake.
- An artist who runs out of time without drawing gets a scribble. If the host goes on without an artist who sent nothing, their turn is passed over.
- The reveal shows who wrote each fake, who fell for it, and the real title.
- It ships with a simple drawn cast, cover, title and synthesized sounds. The owner can replace the art later.

## Errors

- A step used in `play` but not declared in `steps` fails with a message naming it when the round is dealt, which the shared tests catch.
- `npm run register` rejects a playable game whose `game.json` lacks the `actions` network capability. Today that breaks every answer without a warning.
- If a `timeout` answer is invalid, it is dropped and the seat counts as having no answer.

## Testing

- Shared step tests: each core step supplies sample prompts with good and bad answers. Check validation, timeouts and JSON round trips.
- Shared game tests: play every step-based game through a full match at its smallest and largest size, including timeouts and a missing player. Assert that no phone view holds another seat's prompt or answer.
- One browser test plays Sketchy Business with a TV and phones.
- All existing rule tests pass unchanged. The existing browser suites pass, apart from finding games by name instead of shelf position, because a fifth game moves the shelf cards.

## Release

Work stays on a branch until the owner has played the new game. Pushing to `main` publishes it to the public site.

## Left to the builder

File names inside the shared TV modules, class names, exact wire fields, the phrase list, colors, sounds, and the order of the work.
