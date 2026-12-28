# Sketchy Business

For 3 to 8 players, from about age 8. A match takes about ten minutes.

1. Everybody secretly draws a silly phrase at the same time. 75 seconds.
2. The TV shows one drawing. Everybody except the artist writes a fake title. 40 seconds.
3. Everybody except the artist picks the title they believe is real. 25 seconds.
4. The TV reveals who wrote what and who fell for it. Then the next drawing.

## Points

- 2 for picking the real title.
- 1 for each player who picks your fake.
- 1 to the artist for each player who picks the real title.

Tables of 3 or 4 play three rounds, 5 or 6 play two, and 7 or 8 play one.

## Details worth knowing

- The real title is refused as a fake, whatever the capitals, punctuation or leading "a". Two players with the same fake share one line and both score.
- All titles are printed in the same style, so typing habits give nothing away. Nobody is offered their own fake.
- With few fakes, the list is filled with decoys that fit the drawing.
- An unfinished drawing or title counts when the time runs out. A blank page becomes a scribble.

## Where to change things

- `prompts.ts`: one phrase and three decoys per line, 40 characters at most.
- `round.tsx`: timing, order, points and what the TV shows.
- `round.scss` and `phone.scss`: the look of the TV and the phones.
- `roster.ts`: the characters. Run `npx tsx tools/rosters.ts` afterwards.
- `art/cover.png`: a close-up of Scribble and Splat for the shelf.
- `Notebook.tsx`, `Doodles.tsx` and `menu.scss`: the illustrated title, hand-lettered logo, cast and motion.
