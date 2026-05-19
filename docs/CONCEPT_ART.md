# Concept Art

Planetary Nursery is built as a reference-composite game scene. The approved concept art is treated as the visual source of truth, and the active game overlays dynamic canvas pieces into the tank area.

## Primary Reference

![Planetary Nursery v2 concept](../resources/planetary_nursery_asset_pack/references/concept_art_planetary_nursery_v2.png)

This is the main target for composition, mood, tank proportions, title placement, and merge-chain panel styling.

## Gameplay Backdrop

![Empty tank gameplay backdrop](../resources/planetary_nursery_asset_pack/backgrounds/gameplay_scene_empty_tank_v2_1536x1152.png)

The gameplay backdrop keeps the room, logo, glass beveling, cloudy glass, wood base, and right chain-panel area. The tank is cleaned out so live objects can move through the canvas layer without fighting baked-in objects.

## Asset Sheet References

![Painterly generated asset sheet](../resources/planetary_nursery_asset_pack/references/generated_asset_sheet_painterly.png)

![UI mockup generated asset sheet](../resources/planetary_nursery_asset_pack/references/generated_asset_sheet_ui_mockup.png)

These sheets are retained for art-direction and extraction reference. Gameplay sprites now use the v2 merge-level assets.

## Merge Sprites

| Level | Sprite |
| --- | --- |
| Dust Cloud | ![Dust Cloud](../resources/planetary_nursery_asset_pack/sprites/merge_levels/v2/dust_cloud.png) |
| Pebble | ![Pebble](../resources/planetary_nursery_asset_pack/sprites/merge_levels/v2/pebble.png) |
| Asteroid | ![Asteroid](../resources/planetary_nursery_asset_pack/sprites/merge_levels/v2/asteroid.png) |
| Moon | ![Moon](../resources/planetary_nursery_asset_pack/sprites/merge_levels/v2/moon.png) |
| Rocky Planet | ![Rocky Planet](../resources/planetary_nursery_asset_pack/sprites/merge_levels/v2/rocky_planet.png) |
| Gas Giant | ![Gas Giant](../resources/planetary_nursery_asset_pack/sprites/merge_levels/v2/gas_giant.png) |
| Star | ![Star](../resources/planetary_nursery_asset_pack/sprites/merge_levels/v2/star.png) |
| Black Hole | ![Black Hole](../resources/planetary_nursery_asset_pack/sprites/merge_levels/v2/black_hole.png) |
| Big Bang | ![Big Bang](../resources/planetary_nursery_asset_pack/sprites/merge_levels/v2/big_bang.png) |

## Implementation Notes

- The canvas render viewport is mapped to the visible tank region from the source concept.
- The play bounds are configured in `src/themes/planetaryNursery.ts` under `ui.referenceScene.boardInnerRect`.
- The right-side play bound has been extended to meet the visual glass edge while preserving the left-side margin.
- The preview cloud is a live overlay layer, not baked into the active gameplay backdrop.
- Sprites are alpha-trimmed at draw time to reduce invisible padding and improve physical contact perception.
