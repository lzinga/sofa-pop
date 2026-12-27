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
- Moving the four current games to steps.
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

`games/copycats/draw.ts` becomes a re-export of the moved drawing code, so Copycats keeps working unchanged.

## The step contract

```ts
interface Step<Prompt, Answer> {
  seconds: number
  valid(answer: unknown, prompt: Prompt): answer is Answer   // runs on the TV
  timeout?(prompt: Prompt): Answer                           // omit to leave no answer
  phone(root: HTMLElement, prompt: Prompt, submit: (answer: Answer) => void): void | (() => void)
  tv(root: HTMLElement, answer: Answer, prompt: Prompt): void | (() => void)
}
```

`tv` draws one player's answer on a card. Prompts and answers are plain JSON values. Drafts are left out until a step needs them.

`step.ask(prompt, options)` places a step in a round:

- `prompt` is one value for everybody, a function of the seat, or a function of the seat and the round so far. It is evaluated on the TV when the step opens.
- `who`: the seats that act. Everybody by default. Others see "Look at the TV!".
- `show`: an earlier step whose answers stay on the TV during this one. The TV presents them first while phones wait, then opens the step.
- `needed`: this step is pointless without these seats, so losing one deals the round again.
- `coach`: the TV line shown while people answer.

`defineRound({steps, deal})` declares all steps by name, because the phone finds the right controls by that name. `deal({players, names, turn, memory})` runs only on the TV and returns `title`, `brief`, optional `recap`, `play`, `score(seat, round)` and `result(round)`, the TV's closing line. `memory` is a plain object for things the game must remember between rounds, such as who has drawn. The engine empties it when a match starts, and undoes changes from a round that is dealt again. The round object offers `answers(step)`, a typed map by seat, and `mostVoted(step)`, which is undefined on a tie or without votes.

## How a round runs

Brief, then each step in order, then the result, then final scores after the last round.

- A step ends when everybody in `who` has answered, or at the deadline. The host can pause, add 15 seconds, or go on early as today.
- At the deadline, `timeout` fills in an answer. Without it the seat has no answer, and scoring must cope with that.
- Scores are whatever `score` returns, with no "no votes means zero" rule. Scoring runs once, on the TV.
- The result shows the cards of the last `show`, or of the last step if there is none, then the points for each player.
- The host may go on without missing players under the current timing rules in `core/Absence.ts`. They drop out of the remaining steps. If one is `needed`, the round is dealt again with those present. `defineRound` takes an optional `fewest`, 2 by default as today. Below that, the TV says there are too few players.
- A phone that reconnects gets the current step, or its "sent" state.
- An answer names the round and step it is for. The TV refuses late, repeated, out-of-turn or invalid answers.

## Fitting it into the engine

- `LobbyGame.round` accepts either today's `RoundDefinition` or a step round. Current games keep `RoundState` and its screen flow.
- Step rounds get their own state class. It and `RoundState` share an interface covering what `Room`, `Match` and `Absence` use.
- Step rounds get their own TV screen. The parts both screens need move out of `core/RoundScreen.ts` into shared modules: host controls, countdown, missing-player line and final scores. This is a move, not a rewrite.
- The phone view gains the step name, its position and the seat's prompt. `src/phoneRound.ts` mounts the step's controls and keeps doing timers, errors and the sent state.

## The first game: Sketchy Business (working title)

One player secretly draws a word. Everybody else guesses it from four choices.

- 3 to 8 players. Everybody draws once, so `rounds` may be `"players"`. The length is the number of players present when the match starts, and stays fixed.
- Draw for 45 seconds, then guess for 20.
- Each right guess earns 2 points. The artist earns 1 point per right guess.
- An artist who runs out of time gets a scribble, and guessing goes on.
- The artist is `needed`. If the host goes on without them, another player draws a new word. Each round goes to the present player who has drawn least, in seat order, so a returning player gets their missed turn if a round is left.
- A match needs 3 players to start and may go on with 2.
- At least 60 original words, each with three fitting wrong choices. Choices are shuffled.
- It ships with a simple drawn cast, cover, title and synthesized sounds, using `tools/rosters.ts` and `src/quickGame.ts`. The owner can replace the art later.

## Errors

- A step used in `play` but not declared in `steps` fails with a message naming it when the round is dealt, which the shared tests catch.
- `npm run register` rejects a playable game whose `game.json` lacks the `actions` network capability. Today that breaks every answer without a warning.
- If a `timeout` answer is invalid, it is dropped and the seat counts as having no answer.

## Testing

- Shared step tests: each core step supplies sample prompts with good and bad answers. Check validation, timeouts and JSON round trips.
- Shared game tests: play every step-based game through a full match at its smallest and largest size, including timeouts, a missing player and a `needed` player leaving. Assert that no phone view holds another seat's prompt or answer.
- One browser test plays Sketchy Business with a TV and phones.
- All existing rule tests pass unchanged. The existing browser suites pass, apart from finding games by name instead of shelf position, because a fifth game moves the cards.

## Release

Work stays on a branch until the owner has played the new game. Pushing to `main` publishes it to the public site.

## Left to the builder

File names inside the shared TV modules, class names, exact wire fields, the word list, colors, sounds, and the order of the work.
