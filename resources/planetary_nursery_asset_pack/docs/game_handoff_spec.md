# Planetary Nursery - Game Handoff Spec

## Core Game Loop

Player drags horizontally to position the next celestial object, then drops it into a glass nursery container. Matching objects merge into the next cosmic stage. The objective is to reach Big Bang while delaying overflow above the danger line.

## Merge Chain

1. Dust Cloud
2. Pebble
3. Asteroid
4. Moon
5. Rocky Planet
6. Gas Giant
7. Star
8. Black Hole
9. Big Bang

## Visual Style

- Cozy bedtime nursery + deep space observatory.
- Large soft sprites, rounded shapes, visible glow layers.
- Palette: midnight navy, violet, lavender, cyan, warm gold, cream highlights.
- UI: translucent blue glass, gold trim, purple panel interiors, soft star particles.
- Mood: magical, calm, toy-like, not hard sci-fi.

## Physics Recommendations

- Physics bodies should use circular colliders, not polygon pixel masks, even for irregular-looking sprites.
- Use the `radius_px_at_1080p` values in `data/physics_and_merge_chain.json` as first-pass collider sizes.
- Add a 0.2 second merge cooldown to newly spawned objects to prevent chain jitter.
- Merge at midpoint of the two source objects.
- Add a short upward/side impulse on successful merge so the board feels lively.
- Game over only if any settled object remains above the danger line for 2.5 seconds.

## Scoring

Suggested simple score: add the new object's level score when a merge creates it. Values are included in `data/physics_and_merge_chain.json`.

## UI Layout

The included layout data targets 1080x1920 portrait gameplay. The right-side chain panel is also provided for landscape/tablet layouts.

## Audio Mapping

- Drop object: `sfx_object_drop.wav`
- Small merge levels 0-3: `sfx_merge_small.wav`
- Large merge levels 4-6: `sfx_merge_big.wav`
- Star creation: `sfx_star_ignite.wav`
- Black Hole creation: `sfx_black_hole_warp.wav`
- Big Bang creation / new record: `sfx_new_record.wav`
- Ambient loop: `music_nursery_in_space_loop_16s.wav`

## Production Caveat

This pack is suitable for prototype/developer handoff and style lock. For a commercial release, run a polishing pass on sprite silhouettes, animation timing, audio mastering, and final UI text rendering.
