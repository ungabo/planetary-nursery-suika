# City Builder Drop — Developer Asset Pack

This pack is built from the approved City Builder concept direction. It includes extracted concept-style building sprites, theme variants, UI pieces, effects, backgrounds, audio prototype WAVs, and JSON manifests for implementation.

## Key folders

- `sprites/buildings/modern/` — main merge chain sprites: Tent → Shack → House → Apartment → Skyscraper → District → Metropolis → Megacity.
- `sprites/buildings/old_time/` — old-time theme variants derived from the main chain.
- `sprites/buildings/future/` — future/neon theme variants derived from the main chain.
- `backgrounds/` — 1920×1080 and 1080×1920 background concepts for day, sunset, night, rain, storm, old-time, and future themes.
- `ui/` — board frame, base, top bar, buttons, panels, notes, and logo crops.
- `effects/` — particles, merge burst animation, dust puff animation, warning flash animation, drop guide, and MERGE text effect.
- `audio/` — WAV prototype SFX/music loops.
- `data/` — merge chain, physics, theme, UI, audio, animation, and QA JSON.
- `references/` — source concept images and raw crops.

## Transparency / alpha handling

The building sprites are exported as transparent PNGs with alpha only around the sprite. Visible interiors are forced opaque; alpha-bleed is applied to transparent pixels to avoid black/white matte fringes when rendered over arbitrary backgrounds. See `data/asset_quality_report.json` for the per-sprite checks.

## Practical handoff notes

Use `data/merge_chain_and_physics.json` as the implementation baseline. The 512px sprites are standardized for engine import; use the listed physics radius to scale each merge object in gameplay. The `_256` files are smaller imports, and `ui/icons/*_icon_128.png` are menu/chain icons.

Audio is procedural prototype audio. It is usable for timing and implementation, but final commercial release should run through dedicated sound design/mastering.
