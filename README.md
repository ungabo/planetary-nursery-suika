# Planetary Nursery

A web-first Suika-style merge game prototype built around a cozy cosmic nursery concept-art direction. Players drop celestial objects into a glass tank, merge matching objects, and grow the chain from tiny stardust into a Big Bang.

![Planetary Nursery concept art](resources/planetary_nursery_asset_pack/references/concept_art_planetary_nursery_v2.png)

## Current Status

- Web prototype built with Vite, React, TypeScript, and Matter.js.
- Active theme: `Planetary Nursery`.
- Concept-composite gameplay scene: the tank art is part of the backdrop, while the canvas draws only live pieces, drop guide, preview cloud, and effects.
- Theme-pack architecture is in place so later asset packs can replace the nursery theme or appear in the theme picker.
- Future platform plan: tune on web first, then wrap or port for Windows, Android, and iOS.

## Gameplay

The player moves a preview cloud left and right over the glass tank, drops the current object, and merges matching objects into the next level.

Current merge chain:

1. Dust Cloud
2. Pebble
3. Asteroid
4. Moon
5. Rocky Planet
6. Gas Giant
7. Star
8. Black Hole
9. Big Bang

Physics, merge values, spawn distribution, score values, and sprite references live in:

```text
resources/planetary_nursery_asset_pack/data/physics_and_merge_chain.json
```

## Visual Direction

The app is built to match the approved reference composition as closely as practical while still allowing dynamic gameplay. Menu/reference screens can use the full populated concept art; active gameplay uses a cleaned empty-tank version of the same scene.

Key art files:

- Full concept scene: `resources/planetary_nursery_asset_pack/references/concept_art_planetary_nursery_v2.png`
- Active gameplay backdrop: `resources/planetary_nursery_asset_pack/backgrounds/gameplay_scene_empty_tank_v2_1536x1152.png`
- Merge sprites: `resources/planetary_nursery_asset_pack/sprites/merge_levels/v2/`
- Big Bang generated source: `resources/planetary_nursery_asset_pack/source/generated/big_bang_photorealistic_source.png`

More detail is in [docs/CONCEPT_ART.md](docs/CONCEPT_ART.md).

## Tech Stack

- React 19
- TypeScript
- Vite
- Matter.js
- Canvas 2D rendering
- Theme-driven JSON asset packs

## Local Development

Install dependencies:

```bash
npm install
```

Run the web dev server:

```bash
npm run dev
```

Build production assets:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

The local dev server is configured for `127.0.0.1` in `package.json`.

## Project Structure

```text
src/
  App.tsx                  App shell, theme picker, HUD, panels
  game/
    SuikaEngine.ts         Matter.js world, merges, canvas rendering
    GameCanvas.tsx         React wrapper for the canvas engine
    AudioDeck.ts           Theme audio playback
  themes/
    planetaryNursery.ts    Theme registration and asset path mapping
    types.ts               Theme and pack contract types

resources/
  planetary_nursery_asset_pack/
    backgrounds/           Gameplay and room backgrounds
    data/                  Physics, layout, animation, audio manifests
    references/            Concept art and reference sheets
    sprites/               Merge pieces, characters, props
    ui/                    Icons, panels, buttons, overlays
  city_builder_drop_asset_pack/
    ...                    Experimental/future theme pack material

docs/
  CONCEPT_ART.md           Concept-art guide and image gallery
  ARCHITECTURE.md          Runtime and theme-pack architecture
  theme-packs.md           Theme-pack replacement contract
```

## Theme Packs

The game is intentionally not hardcoded to one art set. A future theme can be added by creating another asset pack under `resources`, adding the same manifest files, then registering a new `GameTheme` in `src/themes`.

See [docs/theme-packs.md](docs/theme-packs.md) and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Asset Rights

This repository includes prototype game art and generated concept-art assets. Before commercial distribution, perform normal legal/IP review and confirm final licensing for all art, audio, fonts, engines, plugins, and middleware. No font files are included; gameplay text is rendered in-engine.

## Roadmap

- Continue web gameplay tuning: merge thresholds, sprite silhouettes, score/HUD placement, and tank-bound alignment.
- Add polished menu states using the populated concept scene.
- Add more theme packs and expose theme selection when multiple complete packs are registered.
- Evaluate power-ups after the core loop feels reliable.
- Package for Windows, Android, and iOS after the web version is stable.
