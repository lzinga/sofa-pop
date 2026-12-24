# Copycats · Operation Second Dinner

## How to play with 4–10 players

One cat copied a dinner ticket to get a second helping. Open the [playtest](http://localhost:3218/?playtest) or [practice room](http://localhost:3218/practice.html) after starting the server. Choose **Host a party → Copycats → Play**, pick a different cat on each phone and choose **Start round** on the TV.

1. Read your private ticket and answer it. One random player gets a subtly different question. Nobody gets a role announcement.
2. When everyone has submitted, choose **Reveal entries**. Compare the responses with the majority question shown on TV. Discuss who might have answered a different question.
3. Vote on each phone for another player. Choose **Show results**. The Copycat gets caught only if they receive more votes than every other player. A tie lets them escape.
4. Choose **Play again** for the next activity. Each round picks a new random seat, which can be the same player again.

## Editing the cast

The roster in **game.json** is shared by the TV, phones, studio and sprite packer. The character ID connects the art, sound and saved sound settings. The display name can change independently.

| To change Plum | Edit |
| --- | --- |
| Picture | `art/sprites/plum.png` |
| Original join sound | `audio/joins/plum.wav` |
| Name or entrance | The `plum` record in `game.json` |
| Animation movement | `poses.ts` |
| Available reactions and cooldown | `game.ts` |
| Title and lobby behavior | `scenes.ts` |
| Menu and lobby arrangements | `audio/music.ts` |
| Button chimes in the title and lobby | `audio/buttons.ts` |

Use square PNGs matching the other actors, currently **336 × 336** with transparent backgrounds. A complete new character needs one roster entry, one PNG and one WAV with the same lowercase ID. Leave the roster order stable during a session. Custom sounds set in the studio are local to that browser. Use **Restore original** there to hear a replaced recording.

**Edit one file per cat in `art/sprites/`.** The filename is the stable ID. For example, Oregeno uses `oregano.png` and Pippin uses `pippin.png`. The folder must contain exactly the roster PNGs. The three additional synthesized join cues can be regenerated with `node --import tsx tools/catSounds.ts`.

Open [the live cast grid](http://localhost:3218/grid.html?game=copycats) with `npm start` running or select **View cast grid** in the sound studio. Saving a same-sized replacement updates open TV, controller, studio and grid pages. An incomplete or invalid PNG leaves the last valid grid on screen. Fix the file and save again. Restart the preview after changing roster IDs, order, dimensions or other source files.

For a static site, rebuild and publish the contents of `dist/`. Open `grid.html?game=copycats` on the site to see its current labeled grid. The build changes asset URL versions whenever art or layout changes. Screenshots in `test-results/` capture a particular test run.

## Second Dinner tickets

Run `npm run test:core` for entry validation and voting, then `npm run test:family` for the browser flow. Check that exactly one phone gets a different prompt, each activity uses the same controls for everyone, and a reloaded phone keeps its accepted submission. Check both a tie and a successful catch.

The first round takes a short text answer. **Play again** rotates through sketching, choosing exactly two pantry items, setting the Meow Meter, then a new text question. Add prompt pairs to `round.ts`. Both questions must work with the same controls. Only one phone gets the alternate prompt. The TV validates submissions against the current activity. Drawing input and rendering live in `draw.ts`. Snack and meter controls live in `pantry.ts`.

## Atlas

The build creates `games/copycats/art/cast.png` and `cast.json` in the site. The TV draws named atlas frames. The phone uses the same sheet as a background without loading Phaser. For example, inside a Phaser scene after preloading the atlas:

```ts
this.add.image(800, 450, 'games/copycats/art/cast', 'plum')
```

The marquee, detective, suspect and footlights are in **art/menu/**. The three controls are Phaser buttons. Edit their labels, icons, sounds and actions in `scenes.ts`, and position them using the `slots` rectangles in `art/menu/layout.json`. The old button PNGs are reference art only. The shelf uses its own `art/cover.png`.

Only the individual sprites and roster are inputs to the atlas. The standalone title illustration and box cover are separate compositions.
