# Theme Pack Contract

The web build keeps the game rules separate from the art pack. The Matter.js board, merge logic, scoring, pointer controls, pause, restart, audio, and game-over timing live in `src/game`. Theme-specific paths, colors, layout JSON, animation JSON, and audio JSON live in `src/themes`.

## Adding Another Theme

1. Add a sibling folder under `resources`, for example `resources/candy_cloud_asset_pack`.
2. Keep the same core data files:
   - `data/physics_and_merge_chain.json`
   - `data/ui_layout_portrait_1080x1920.json`
   - `data/audio_manifest.json`
   - `data/animation_manifest.json`
3. Keep each merge level entry shaped like the Planetary Nursery pack:
   - `id`
   - `display_name`
   - `level`
   - `radius_px_at_1080p`
   - `mass`
   - `score`
   - `sprite`
   - `icon`
   - optional `sound_spawn`
4. Create `src/themes/myTheme.ts` by copying `src/themes/planetaryNursery.ts` and changing the import paths, `id`, `name`, `colors`, and UI/decorative asset names.
5. If the theme has a reference-composite scene like Planetary Nursery, set `ui.sceneBackdrop` to the full/menu concept image and `ui.gameplaySceneBackdrop` to the cleaned active-play image. The gameplay backdrop should already contain the empty container art; the canvas only draws the live pieces, guide, and effects. Add `ui.referenceScene` metadata for the source image size, CSS stage placement, canvas render viewport, physics play bounds, and optional danger line. If the theme does not provide a reference scene, the app falls back to the theme's room/background layers and still uses the same playable board.
6. Add the new export to `src/themes/index.ts`:

```ts
export const themes = [planetaryNurseryTheme, myTheme] satisfies GameTheme[];
```

The theme picker will appear automatically once more than one theme is registered.

## Port Plan

The current version is browser-first. For Windows, Android, and iOS later, keep `src/game/SuikaEngine.ts` as the gameplay source of truth and wrap the web bundle with a shell such as Tauri, Capacitor, or a native WebView. If we decide to move away from WebView wrappers, the same JSON pack contract can be reused by a native engine.
