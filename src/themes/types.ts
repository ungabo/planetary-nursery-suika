export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Position {
  x: number;
  y: number;
}

export interface Size {
  w: number;
  h: number;
}

export interface MergeLevelDefinition {
  id: string;
  display_name: string;
  level: number;
  radius_px_at_1080p: number;
  mass: number;
  score: number;
  sprite: string;
  icon: string;
  sound_spawn?: string;
}

export interface PhysicsManifest {
  board_reference_resolution: {
    width: number;
    height: number;
  };
  board_inner_rect_portrait: Rect;
  danger_line_y: number;
  game_over_hold_seconds: number;
  gravity: number;
  global_restitution: number;
  global_friction: number;
  merge_rule: string;
  spawn_distribution: Record<string, number>;
  merge_chain: MergeLevelDefinition[];
}

export interface LayoutManifest {
  target: string;
  background: string;
  game_board_frame: {
    asset: string;
    position: Position;
    size: Size;
  };
  wood_base: {
    asset: string;
    position: Position;
    size: Size;
  };
  top_score_bar: {
    asset: string;
    position: Position;
  };
  next_piece_slot: {
    asset: string;
    position: Position;
  };
  right_chain_panel_optional_landscape: {
    asset: string;
  };
  buttons: Record<
    string,
    {
      asset: string;
      position: Position;
    }
  >;
}

export interface AudioManifest {
  music: Record<string, string>;
  sfx: Record<string, string>;
  implementation_notes?: string;
}

export interface AnimationDefinition {
  fps: number;
  loop: boolean;
  frames: string[];
  sheet: string;
  sheet_grid: {
    cols: number;
    rows: number;
    cell_w: number;
    cell_h: number;
  };
}

export interface AnimationManifest {
  merge_burst: AnimationDefinition;
  pop_puff: AnimationDefinition;
  black_hole_warp: AnimationDefinition;
}

export interface ReferenceSceneLayout {
  sourceSize: {
    width: number;
    height: number;
  };
  stage: {
    leftPct: number;
    topPct: number;
    widthPct: number;
    aspectW: number;
    aspectH: number;
  };
  renderViewport: Rect;
  boardInnerRect: Rect;
  dangerLineY?: number;
}

export interface ThemeUiAssets {
  sceneBackdrop?: string;
  gameplaySceneBackdrop?: string;
  referenceScene?: ReferenceSceneLayout;
  playfieldPattern?: string;
  logo: string;
  boardFrame: string;
  woodBase: string;
  scoreBar: string;
  nextPieceSlot: string;
  chainPanel: string;
  modalPanel: string;
  progressBar: string;
  bannerRibbon: string;
  dropGuide: string;
  dropPreviewCloud?: string;
  buttons: {
    base: string;
    check: string;
    close: string;
    home: string;
    pause: string;
    play: string;
    question: string;
    restart: string;
    settings: string;
    sound: string;
  };
}

export interface DecorativeAssets {
  alienGuideCheer: string;
  alienGuideReading: string;
  alienGuideSleep: string;
  alienGuideSurprised: string;
  rocketToy: string;
  telescope: string;
  starPlush: string;
  starLamp: string;
  cosmicBook: string;
  hangingMobile: string;
}

export interface ThemeColors {
  pageBackground: string;
  panelBackground: string;
  text: string;
  mutedText: string;
  gold: string;
  accent: string;
  danger: string;
  glass: string;
}

export interface GameTheme {
  id: string;
  name: string;
  version: string;
  packRoot: string;
  physics: PhysicsManifest;
  layout: LayoutManifest;
  audio: AudioManifest;
  animations: AnimationManifest;
  ui: ThemeUiAssets;
  decorative: DecorativeAssets;
  colors: ThemeColors;
  assetPaths: string[];
  resolveAsset: (path: string) => string;
}
