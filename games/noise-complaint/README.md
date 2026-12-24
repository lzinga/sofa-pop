# Noise Complaint

## How to play with 3–10 players

Run `npm start` from the repository root after `npm ci`. Open the [playtest](http://localhost:3218/?playtest) or [practice room](http://localhost:3218/practice.html). Choose **Host a party → Noise Complaint → Play**, pick characters and choose **Start round** on the TV.

1. Read the scene and your secret sound on your phone. Tell the story with four one-second sound effects. Use your assigned sound at least once. Repeats are allowed.
2. Set each beat, listen with **Preview**, adjust the order and press **Send story**. If the button asks for a sound, put it back in the sequence.
3. After all entries arrive, choose **Reveal entries**. Press **Play story** on each TV card. Vote on your phone for another player's funniest story.
4. Choose **Show results**. The highest vote count wins. Tied leaders are highlighted together. **Play again** changes the scene.

## Development and checks

- [round.ts](round.ts) owns the scenes, effect list, private assignments, composer, playback and validation. [scenes.ts](scenes.ts) supplies title help. The shared TV runs the vote.
- An entry is four single-digit indices into eight sounds. The validator checks the assigned sound using the prompt suffix. Keep sound names unique. If you change the count, format or assignment text, update the parser, validator and both playback paths together.
- Run `npm run test:family` from the root. Manually check that removing the required sound disables submission, playing a second card stops the first, and leaving the round stops playback. Verify TV mute separately from phone preview volume.
