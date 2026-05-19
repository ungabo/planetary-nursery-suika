# Game Handoff Spec

## Gameplay loop

1. Player moves the crane horizontally.
2. A building sprite drops into the glass city box.
3. Matching building levels merge on contact after a short settle/contact threshold.
4. Merged object upgrades to the next level, emits sparks/dust, and awards score.
5. Game ends when settled buildings cross the upper warning line for the configured delay.

## Merge chain

Tent → Shack → House → Apartment → Skyscraper → District → Metropolis → Megacity.

Use `data/merge_chain_and_physics.json` for radii, score values, spawn weights, and physics settings.

## Suggested implementation choices

- Use circular or rounded capsule physics colliders per sprite. Exact silhouette collision is unnecessary and may feel unstable.
- Treat District, Metropolis, and Megacity as circular physics bodies even though their art is irregular; the game feel will be cleaner.
- Use the 512px sprite imports and engine-side scale based on radius.
- Attach `effects/animations/merge_burst_sheet_4x3.png` and `effects/animations/dust_puff_sheet_5x2.png` to merge events.
- Add `audio/sfx/sfx_warning_overheight.wav` when a piece remains above the warning line.

## Theme support

Theme selection should swap:

- `sprites/buildings/{theme}/`
- `backgrounds/*/bg_{theme}_city_*`
- Music loop in `data/theme_manifest.json`

Weather backgrounds are background swaps only unless you choose to add physics modifiers.
