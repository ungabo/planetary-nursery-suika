import animationManifest from "../../resources/planetary_nursery_asset_pack/data/animation_manifest.json";
import audioManifest from "../../resources/planetary_nursery_asset_pack/data/audio_manifest.json";
import layoutManifest from "../../resources/planetary_nursery_asset_pack/data/ui_layout_portrait_1080x1920.json";
import physicsManifest from "../../resources/planetary_nursery_asset_pack/data/physics_and_merge_chain.json";
import type { GameTheme } from "./types";

const packRoot = "resources/planetary_nursery_asset_pack";
const assetModules = import.meta.glob<string>(
  [
    "../../resources/planetary_nursery_asset_pack/audio/**/*.{wav,mp3,ogg}",
    "../../resources/planetary_nursery_asset_pack/backgrounds/**/*.{png,jpg,jpeg,webp}",
    "../../resources/planetary_nursery_asset_pack/effects/**/*.{png,jpg,jpeg,webp}",
    "../../resources/planetary_nursery_asset_pack/references/concept_art*.{png,jpg,jpeg,webp}",
    "../../resources/planetary_nursery_asset_pack/sprites/characters/**/*.{png,jpg,jpeg,webp}",
    "../../resources/planetary_nursery_asset_pack/sprites/merge_levels/*.{png,jpg,jpeg,webp}",
    "../../resources/planetary_nursery_asset_pack/sprites/merge_levels/v2/*.{png,jpg,jpeg,webp}",
    "../../resources/planetary_nursery_asset_pack/sprites/props/**/*.{png,jpg,jpeg,webp}",
    "../../resources/planetary_nursery_asset_pack/ui/**/*.{png,jpg,jpeg,webp}"
  ],
  {
    eager: true,
    query: "?url",
    import: "default"
  }
);

const assetPrefix = "planetary_nursery_asset_pack/";
const assetUrls = Object.fromEntries(
  Object.entries(assetModules).map(([modulePath, url]) => {
    const [, packPath = modulePath] = modulePath.split(assetPrefix);
    return [packPath.replaceAll("\\", "/"), url];
  })
);

const normalizeAssetPath = (path: string) =>
  path.replaceAll("\\", "/").replace(/^\/+/, "").replace(`${packRoot}/`, "");

const resolveAsset = (path: string) => {
  const normalizedPath = normalizeAssetPath(path);
  return assetUrls[normalizedPath] ?? "";
};

export const planetaryNurseryTheme: GameTheme = {
  id: "planetary-nursery",
  name: "Planetary Nursery",
  version: "0.2",
  packRoot,
  physics: physicsManifest,
  layout: layoutManifest,
  audio: audioManifest,
  animations: animationManifest,
  ui: {
    sceneBackdrop: "references/concept_art_planetary_nursery_v2.png",
    gameplaySceneBackdrop: "backgrounds/gameplay_scene_empty_tank_v2_1536x1152.png",
    referenceScene: {
      sourceSize: {
        width: 1536,
        height: 1152
      },
      stage: {
        leftPct: 30.7,
        topPct: 12.35,
        widthPct: 44.9,
        aspectW: 900,
        aspectH: 1200
      },
      renderViewport: {
        x: 90,
        y: 160,
        width: 900,
        height: 1200
      },
      boardInnerRect: {
        x: 134,
        y: 336,
        width: 856,
        height: 970
      },
      dangerLineY: 330
    },
    logo: "ui/title_logo_planetary_nursery.png",
    boardFrame: layoutManifest.game_board_frame.asset,
    woodBase: layoutManifest.wood_base.asset,
    scoreBar: layoutManifest.top_score_bar.asset,
    nextPieceSlot: layoutManifest.next_piece_slot.asset,
    chainPanel: layoutManifest.right_chain_panel_optional_landscape.asset,
    modalPanel: "ui/panels/modal_panel_880x540.png",
    progressBar: "ui/panels/progress_bar_empty_filled_640x120.png",
    bannerRibbon: "ui/panels/banner_ribbon_blank_760x180.png",
    dropGuide: "effects/drop_guide_dashed_line_128x900.png",
    dropPreviewCloud: "ui/overlays/drop_cloud_preview_v2.png",
    buttons: {
      base: "ui/buttons/button_base_192.png",
      check: "ui/buttons/button_check_192.png",
      close: "ui/buttons/button_close_192.png",
      home: "ui/buttons/button_home_192.png",
      pause: "ui/buttons/button_pause_192.png",
      play: "ui/buttons/button_play_192.png",
      question: "ui/buttons/button_question_192.png",
      restart: "ui/buttons/button_restart_192.png",
      settings: "ui/buttons/button_settings_192.png",
      sound: "ui/buttons/button_sound_192.png"
    }
  },
  decorative: {
    alienGuideCheer: "sprites/characters/alien_guide_cheer.png",
    alienGuideReading: "sprites/characters/alien_guide_reading.png",
    alienGuideSleep: "sprites/characters/alien_guide_sleep.png",
    alienGuideSurprised: "sprites/characters/alien_guide_surprised.png",
    rocketToy: "sprites/props/rocket_toy.png",
    telescope: "sprites/props/telescope.png",
    starPlush: "sprites/props/star_plush.png",
    starLamp: "sprites/props/star_lamp.png",
    cosmicBook: "sprites/props/cosmic_book.png",
    hangingMobile: "sprites/props/hanging_mobile.png"
  },
  colors: {
    pageBackground: "#08081d",
    panelBackground: "rgba(23, 15, 58, 0.72)",
    text: "#fff4ce",
    mutedText: "#cfc6ff",
    gold: "#ffd867",
    accent: "#9eeaff",
    danger: "#ff84a7",
    glass: "rgba(143, 215, 255, 0.24)"
  },
  assetPaths: Object.keys(assetUrls),
  resolveAsset
};
