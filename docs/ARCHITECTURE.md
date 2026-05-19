# Architecture

Planetary Nursery is a web-first canvas game with a theme-pack layer. The code keeps core rules separate from the art pack so new themes can be added later without rewriting the engine.

## Runtime Flow

1. `src/main.tsx` mounts the React app.
2. `src/App.tsx` selects the active theme, renders HUD panels, and owns the latest game snapshot.
3. `src/game/GameCanvas.tsx` creates one `SuikaEngine` instance for the active theme.
4. `src/game/SuikaEngine.ts` owns Matter.js physics, object spawning, collision/merge handling, canvas drawing, score state, and audio triggers.
5. The engine emits `GameSnapshot` updates back to React so the UI can render score, next piece, largest piece, pause state, and game-over state.

## Rendering Model

For the Planetary Nursery reference scene, the page background is the cleaned concept-art composite. The canvas is positioned over the tank and draws only:

- live merge objects
- current drop preview
- drop guide
- merge bursts and effects
- pause/game-over overlays

The tank itself is not redrawn by canvas. This keeps the beveled glass and cloudy reference-art look intact.

## Theme Contract

Theme data is concentrated in `src/themes` and `resources/*_asset_pack/data`.

Important fields:

- `physics.merge_chain`: ids, display names, levels, radii, masses, score values, sprites, icons, and spawn sounds.
- `physics.spawn_distribution`: weighted random spawn table.
- `ui.sceneBackdrop`: full concept/menu scene.
- `ui.gameplaySceneBackdrop`: cleaned active-play scene.
- `ui.referenceScene`: source-image dimensions, canvas stage placement, render viewport, board bounds, and danger line.
- `animations`: merge, puff, and black-hole animation frame lists.
- `audio`: sfx and music mappings.

## Asset Resolution

`src/themes/planetaryNursery.ts` uses `import.meta.glob` so Vite fingerprints and bundles asset-pack files while keeping theme definitions readable. Theme paths remain pack-relative, for example:

```text
sprites/merge_levels/v2/moon.png
backgrounds/gameplay_scene_empty_tank_v2_1536x1152.png
```

## Physics Notes

- Bodies are circular even when sprites are irregular.
- Visual sizes and physics radii are defined in `physics_and_merge_chain.json`.
- Merge detection includes a small tolerance so objects that visually touch are not left unmerged.
- A merge cooldown prevents immediate jitter chains after a new object is spawned.
- The game-over timer only starts when settled pieces remain above the danger line.

## Porting Notes

The current build is browser-first. For desktop and mobile, the simplest path is a WebView wrapper such as Tauri or Capacitor after the web game is tuned. A native rewrite could still reuse the JSON theme manifests and raster asset packs.
