# Planetary Nursery - Developer Asset Pack

A handoff pack for a Suika-style merge game using the cozy cosmic nursery visual direction from the concept art.

## Included

- Transparent PNG merge sprites for the 9-object chain:
  Dust Cloud -> Pebble -> Asteroid -> Moon -> Rocky Planet -> Gas Giant -> Star -> Black Hole -> Big Bang
- 256px and 128px icon reductions for the merge objects.
- UI PNGs: board frame, wood base, panels, modal, top bar, next-piece slot, buttons, title logo, progress bar.
- Backgrounds: deep space nebula, nursery room background, portrait gameplay background, starfield tile, and cleaned empty-tank gameplay scenes.
- VFX: sparkle particles, glow orbs, drop guide, merge burst sheet/frames, pop puff sheet/frames, black hole warp sheet/frames.
- Character/prop sprites: alien guide poses, rocket toy, telescope, star plush, book, lamp, hanging mobile.
- Sprite atlases with JSON frame metadata.
- Procedural WAV audio: UI clicks, drop/bounce, merge, stage accents, game over, new record, 16-second ambient loop.
- Data files for physics/colliders, UI layout, animation playback, and audio mapping.
- Original concept/reference images under `/references`.

## Recommended Engine Import

Use the individual transparent PNGs for quickest iteration. Use atlas PNG + JSON if your engine handles packed sheets.

Sprites are authored at high resolution so the developer can downscale in-engine.

## Important Note

The rasterized text in generated reference sheets is for visual direction only. Render gameplay text in-engine for localization, scaling, and legibility.

## Sprite Note

The primary `/sprites/merge_levels/v2/*.png` assets use cleaned concept-derived crops and generated refinements for the closest match to the approved concept art. The Big Bang sprite uses a photorealistic generated source preserved under `/source/generated`.
