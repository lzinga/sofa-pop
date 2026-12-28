# Playtest notes: 24 December 2026

What came up when a family played on a real TV with their own phones, and what should change. **Today** describes the game at the time of the playtest.

## Priority 1 follow-up

- [x] Six-second results and an early start on phones during later briefs.
- [x] TV and phone countdowns, local spoken warning where supported, ticks, pause and repeatable 15-second extensions. See [timing and fallbacks](README.md).
- [x] Shuffled cards, numbered photo ballots and names revealed once votes close. Match photos clear on exit.
- [x] In-page camera on supported HTTPS phones. Tested with a simulated camera.
- [ ] Retest the selfie flow on the original low-memory Android phone.

## All games

- [x] **Shorter waits between rounds.** Moving from one round to the next takes too long. Let people start on their phones while the TV is still finishing.
  - Today: phones show "Look at the TV!" until the TV has finished the result and the next brief. The result alone counts down 12 seconds, or 18 with more than five players. Timings are in `pace` in `core/RoundScreen.ts`.
- [x] **Time limits for answers and drawings.** If somebody misses the limit, make a joke at their expense, send in something random for them and move on.
  - Today: writing never times out. The host can only choose "Go without ..." once a player has been missing or silent for a while.
  - Each game needs its own random entry: a drawing or answer, a face, and a sound story. The jokes also need announcer lines.
- [x] **Random order on the screen.** Shuffle everyone's cards each round, so their position does not give away who made what.
  - Today: cards always appear in seat order. See `table` in `core/RoundScreen.ts`.
- [x] **A livelier, better-sounding narrator.** Five recorded game hosts plus a shared lobby voice, with optional captions and separate voice level. Public questions keep their existing reader.
  - Today: 399 recorded clips from one computer-generated voice. Try other voices and choose by listening on the TV before recording everything again.

## Front Page Faces (the face game)

- [x] **No names during voting.** Show the pictures without the players' names, in random order.
  - Today: every card on the TV shows the player's name and character.
- [x] **End credits.** Finish with a credits scene set to fun music: the newspaper with fake articles and the top-voted and winning pictures.
  - Today: the game ends on the final scores.
- [x] **Crop and zoom in the photo editor.**
  - Today: photos can be stretched and decorated, but not cropped or zoomed.
- [ ] **"Out of memory" when taking a selfie.** It happened on one Android phone and nobody else's. Choosing a picture from the gallery worked on that phone.
  - Likely cause, not confirmed: Android closes the browser while the camera app is open.
  - Already in the code: the game uses less memory, and explains what happened if the photo is lost. Still to do: confirm on that phone whether this helps, and find a more reliable way to take the photo.

## Noise Complaint (the sound game)

- [x] **Different sounds for each player.** Everybody's stories used the same sound effects.
  - Cause: each round deals one set of eight sounds and gives that same set to every player. Deal each player their own set instead. See `dealPalette` in `games/noise-complaint/sounds.ts` and `variant` in `round.ts`.
- [x] **Remove the secret sound.** Let people simply choose the sounds they want.
  - This also changes the rules, the TV and phone text, the announcer lines and the tests.
- [x] **Three sounds per story instead of four.**

## Copycats

- [x] **Tell the copycat that they are the copycat.**
  - Today: nobody knows, not even the copycat, until the real question appears on the TV. The rules and announcer lines say so and need to change too.
  - Keep the phone screens alike at a glance, so a neighbour cannot spot the copycat.

## Keep

- The variety of drawing activities went down well.

## Priority 2 decisions

- Copycats shows a private role label above each question. Only the copycat sees the alternate prompt. The common prompt stays off that phone until voting.
- Noise Complaint deals eight different sounds to each player. Start with three empty slots. A story needs three distinct sounds. Timeout preserves chosen beats and fills the gaps.
- Front Page Faces lets players frame a photo before decorating and return to crop it again. Drawings and stickers stay in place on the canvas.
