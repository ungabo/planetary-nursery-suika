# Transparency QA Notes

Building sprite exports were checked for:

- non-empty visible alpha,
- transparent margin outside the sprite,
- visible interior alpha forced to opaque,
- no black/white matte dependence around transparent edges via alpha-bleed.

Use `data/asset_quality_report.json` for detailed per-file values. UI glass assets intentionally contain transparent central regions because the board interior should show the scene/background behind it.
