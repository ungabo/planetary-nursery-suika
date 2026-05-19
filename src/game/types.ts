export interface GameSnapshot {
  score: number;
  highScore: number;
  currentLevelId: string;
  nextLevelId: string;
  largestLevelId: string;
  paused: boolean;
  muted: boolean;
  gameOver: boolean;
  gameOverProgress: number;
  canDrop: boolean;
}

export interface GameCanvasHandle {
  reset: () => void;
  togglePause: () => boolean;
  setPaused: (paused: boolean) => void;
  toggleMuted: () => boolean;
  setMuted: (muted: boolean) => void;
  nudgeDropX: (delta: number) => void;
  dropCurrent: () => void;
}
