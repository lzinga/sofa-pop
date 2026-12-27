# Reusable Round Steps Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a game list the steps of a round, and prove it with Sketchy Business.

**Architecture:** Steps are plain objects in `core/steps/`, used by both TV and phone. `StepRound` runs them and shares an abstract `Round` base with `RoundState`. `RoundScreen` keeps the match shell and delegates to `VoteShow` or `StepShow`.

**Tech Stack:** TypeScript, Phaser 4, plain DOM, node:test, Playwright.

**Spec:** docs/superpowers/specs/2026-12-27-round-steps-design.md

## Global Constraints

- `core/steps/` imports no Phaser, Tone, `src/` or `games/`, and names no game.
- An answer is at most 65,536 characters once serialized.
- Instructions stay on the TV. Phones show the question, input and countdown.
- The four current games must not play, look or sound different.
- Work stays on the branch. `main` publishes the public site.

## Review Focus

- A half-finished drawing or typed title at the deadline: it is used, not discarded.
- Two players write the same fake title, or the real one: merged with both credited, or refused.
- A phone reloads in the middle of any step: it gets the same step back, or "sent".
- The artist disappears: the group is not stuck, and a missing drawing is passed over.
- Nobody writes a fake: decoys still give at least two choices.

## Tasks

### Task 1: Shared Round base
**Files:** create `core/Round.ts`; modify `core/RoundState.ts`, `core/Absence.ts`, `core/Match.ts`, `core/net/room.ts`.
**Produces:** `abstract class Round` with `held, final, podium, standings, excused, timedOut, clock, seconds, duration, startTimer(), pauseTimer(on), extend(s), name(seat)` and abstract `phase, players, crowd, pending, ready, limit, rules, fewest, nudgeAfter, view, act, expire, advance, points, result, excuse, canLose, redeal`.
- [ ] Move the shared members. `npm run check` and `npm run test:rules` pass with no test edits.
- [ ] Commit.

### Task 2: Step contract, StepRound and core steps
**Files:** create `core/steps/{step,text,choice,draw,vote}.ts`, `core/StepRound.ts`, `tests/steps.test.ts`; delete `games/copycats/draw.ts`.
**Produces:** `defineStep(spec)`, `defineRound(definition)`, `Placed<P,A>`, `StepRules`, `StepDefinition`, `StepRound`, `textStep`, `choiceStep`, `drawStep`, `voteStep`.
- [ ] Write failing tests: order of steps, `who`, empty step passed over, draft used at the deadline, `check` refusal, late, repeated and out-of-turn answers, no answer without `timeout`, excused seats, per-seat privacy, undeclared step error, `mostVoted` ties, each core step's good and bad answers.
- [ ] Implement until they pass. Commit.

### Task 3: Split the TV screen
**Files:** modify `core/RoundScreen.ts`; create `core/VoteShow.ts`, `core/StepShow.ts`; modify `core/LobbyScene.ts`, `src/round.css`.
**Produces:** `interface Show { create, go, update, clear, message, ... }`.
- [ ] Move the write, vote and result screens without changing them. Family, wild, missing, ten, practice suites match the baseline.
- [ ] Add StepShow. Commit.

### Task 4: Phone
**Files:** modify `src/phoneRound.ts`, `src/phone.ts`, `core/RoundState.ts` (view type), `src/phone.css`.
- [ ] Mount the named step. Actions are `step:<round>:<index>` and `draft:<round>:<index>`. Commit.

### Task 5: Sketchy Business
**Files:** create `games/sketchy-business/*`, `tests/sketchy.test.ts`; modify `CREDITS.txt`, `tools/rosters.ts`.
- [ ] Failing tests for scoring, merged and refused fakes, decoys, own fake hidden, artist passed over, rounds by table size, 60 phrases.
- [ ] Implement rules, cast, cover, music, styles. Commit.

### Task 6: Shared game tests, browser test, build check, docs
**Files:** create `tests/play.test.ts`, `tests/sketchy-browser.ts`; modify `tools/register.ts`, `package.json`, `AGENTS.md`, `README.md`, suites that use shelf position.
- [ ] Every `play` game runs a full match at its smallest and largest size, with timeouts and a missing player, without naming a game.
- [ ] Registration rejects a playable game without the `actions` capability.
- [ ] All suites match or beat the baseline. Commit and push.
