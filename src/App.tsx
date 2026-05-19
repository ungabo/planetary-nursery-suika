import { useCallback, useMemo, useRef, useState } from "react";
import { GameCanvas } from "./game/GameCanvas";
import type { GameCanvasHandle, GameSnapshot } from "./game/types";
import { getTheme, themes, type GameTheme, type MergeLevelDefinition } from "./themes";

const findLevel = (theme: GameTheme, id: string) =>
  theme.physics.merge_chain.find((level) => level.id === id) ??
  theme.physics.merge_chain[0];

const createInitialSnapshot = (theme: GameTheme): GameSnapshot => {
  const firstLevel = theme.physics.merge_chain[0];
  const secondLevel = theme.physics.merge_chain[1] ?? firstLevel;

  return {
    score: 0,
    highScore: Number(localStorage.getItem(`suika:${theme.id}:high-score`) ?? 0),
    currentLevelId: firstLevel.id,
    nextLevelId: secondLevel.id,
    largestLevelId: firstLevel.id,
    paused: false,
    muted: false,
    gameOver: false,
    gameOverProgress: 0,
    canDrop: true
  };
};

export function App() {
  const [themeId, setThemeId] = useState(themes[0].id);
  const theme = useMemo(() => getTheme(themeId), [themeId]);
  const [snapshot, setSnapshot] = useState<GameSnapshot>(() => createInitialSnapshot(theme));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const gameRef = useRef<GameCanvasHandle | null>(null);

  const currentLevel = findLevel(theme, snapshot.currentLevelId);
  const nextLevel = findLevel(theme, snapshot.nextLevelId);
  const largestLevel = findLevel(theme, snapshot.largestLevelId);
  const activeSceneBackdrop =
    theme.ui.gameplaySceneBackdrop ??
    theme.ui.sceneBackdrop ??
    "backgrounds/nursery_room_space_window_1920x1080.png";
  const referenceStage = theme.ui.referenceScene?.stage;

  const handleSnapshot = useCallback((nextSnapshot: GameSnapshot) => {
    setSnapshot(nextSnapshot);
  }, []);

  const handleThemeChange = (nextThemeId: string) => {
    setThemeId(nextThemeId);
    const nextTheme = getTheme(nextThemeId);
    setSnapshot(createInitialSnapshot(nextTheme));
    setSettingsOpen(false);
  };

  return (
    <main
      className={theme.ui.sceneBackdrop ? "app-shell has-scene-backdrop" : "app-shell"}
      style={
        {
          "--scene-bg": `url(${theme.resolveAsset("backgrounds/nursery_room_space_window_1920x1080.png")})`,
          "--nebula-bg": `url(${theme.resolveAsset("backgrounds/deep_space_nebula_1920x1080.png")})`,
          "--reference-scene": `url(${theme.resolveAsset(activeSceneBackdrop)})`,
          "--panel-bg": theme.colors.panelBackground,
          "--theme-text": theme.colors.text,
          "--theme-muted": theme.colors.mutedText,
          "--theme-gold": theme.colors.gold,
          "--theme-accent": theme.colors.accent,
          "--reference-stage-left": `${referenceStage?.leftPct ?? 30.7}%`,
          "--reference-stage-top": `${referenceStage?.topPct ?? 12.35}%`,
          "--reference-stage-width": `${referenceStage?.widthPct ?? 44.9}%`,
          "--reference-stage-aspect": `${referenceStage?.aspectW ?? 900} / ${referenceStage?.aspectH ?? 1200}`
        } as React.CSSProperties
      }
    >
      <section className="game-layout" aria-label={`${theme.name} game`}>
        <aside className="brand-rail" aria-label="Game status">
          <img
            className="hanging-mobile"
            src={theme.resolveAsset(theme.decorative.hangingMobile)}
            alt=""
            draggable={false}
          />
          <img
            className="brand-logo"
            src={theme.resolveAsset(theme.ui.logo)}
            alt={theme.name}
            draggable={false}
          />
          <div
            className="logo-ribbon"
            style={{ "--logo-ribbon": `url(${theme.resolveAsset(theme.ui.bannerRibbon)})` } as React.CSSProperties}
          >
            Merge. Grow. Become the Cosmos.
          </div>

          <div className="status-stack">
            <StatBlock label="Best" value={snapshot.highScore.toLocaleString()} />
            <StatBlock label="Peak" value={largestLevel.display_name} />
          </div>

          <div className="theme-picker">
            <label htmlFor="theme-select">Theme</label>
            <select
              id="theme-select"
              value={theme.id}
              disabled={themes.length === 1}
              onChange={(event) => handleThemeChange(event.target.value)}
            >
              {themes.map((availableTheme) => (
                <option value={availableTheme.id} key={availableTheme.id}>
                  {availableTheme.name}
                </option>
              ))}
            </select>
          </div>

          <div className="guide-character" aria-hidden="true">
            <span className="nursery-table" />
            <img
              src={theme.resolveAsset(theme.decorative.alienGuideReading)}
              alt=""
              draggable={false}
            />
            <img
              src={theme.resolveAsset(theme.decorative.rocketToy)}
              alt=""
              draggable={false}
            />
            <img
              src={theme.resolveAsset(theme.decorative.starLamp)}
              alt=""
              draggable={false}
            />
            <img
              src={theme.resolveAsset(theme.decorative.telescope)}
              alt=""
              draggable={false}
            />
          </div>
        </aside>

        <section className="stage-shell" aria-label="Play area">
          <GameCanvas
            key={theme.id}
            ref={gameRef}
            theme={theme}
            onSnapshot={handleSnapshot}
          />

          <div className="top-controls top-controls-left" aria-label="Game controls">
            <IconButton
              label={snapshot.paused ? "Resume" : "Pause"}
              image={theme.resolveAsset(snapshot.paused ? theme.ui.buttons.play : theme.ui.buttons.pause)}
              onClick={() => gameRef.current?.togglePause()}
            />
            <IconButton
              label="Restart"
              image={theme.resolveAsset(theme.ui.buttons.restart)}
              onClick={() => gameRef.current?.reset()}
            />
          </div>

          <div className="top-controls top-controls-right" aria-label="Sound and settings">
            <IconButton
              label={snapshot.muted ? "Sound on" : "Sound off"}
              image={theme.resolveAsset(theme.ui.buttons.sound)}
              onClick={() => gameRef.current?.toggleMuted()}
            />
            <IconButton
              label="Settings"
              image={theme.resolveAsset(theme.ui.buttons.settings)}
              onClick={() => setSettingsOpen(true)}
            />
          </div>

          <ScorePlate theme={theme} score={snapshot.score} />
          <NextPiece theme={theme} level={nextLevel} />

          <div className="mobile-chain" aria-label="Merge chain">
            {theme.physics.merge_chain.map((level) => (
              <img
                key={level.id}
                className={level.id === largestLevel.id ? "is-peak" : ""}
                src={theme.resolveAsset(level.icon)}
                alt={level.display_name}
                draggable={false}
              />
            ))}
          </div>

          {(settingsOpen || snapshot.gameOver) && (
            <GameModal
              theme={theme}
              snapshot={snapshot}
              currentLevel={currentLevel}
              settingsOpen={settingsOpen}
              onClose={() => setSettingsOpen(false)}
              onRestart={() => {
                setSettingsOpen(false);
                gameRef.current?.reset();
              }}
              onThemeChange={handleThemeChange}
            />
          )}
        </section>

        <aside className="chain-rail" aria-label="Merge chain">
          <div
            className="chain-panel"
            style={
              {
                "--chain-panel": `url(${theme.resolveAsset(theme.ui.chainPanel)})`,
                "--chain-ribbon": `url(${theme.resolveAsset(theme.ui.bannerRibbon)})`
              } as React.CSSProperties
            }
          >
            <h2>From Tiny to Infinite</h2>
            <ol>
              {theme.physics.merge_chain.map((level) => (
                <li
                  key={level.id}
                  className={
                    level.level <= largestLevel.level ? "chain-item is-unlocked" : "chain-item"
                  }
                >
                  <img src={theme.resolveAsset(level.icon)} alt="" draggable={false} />
                  <span>{level.display_name}</span>
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </section>
    </main>
  );
}

function StatBlock({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-block">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function IconButton({
  label,
  image,
  onClick
}: {
  label: string;
  image: string;
  onClick: () => void;
}) {
  return (
    <button className="icon-button" type="button" aria-label={label} title={label} onClick={onClick}>
      <img src={image} alt="" draggable={false} />
    </button>
  );
}

function ScorePlate({ theme, score }: { theme: GameTheme; score: number }) {
  return (
    <div
      className="score-plate"
      style={{ "--score-panel": `url(${theme.resolveAsset(theme.ui.bannerRibbon)})` } as React.CSSProperties}
    >
      <span>Score</span>
      <strong>{score.toLocaleString()}</strong>
    </div>
  );
}

function NextPiece({ theme, level }: { theme: GameTheme; level: MergeLevelDefinition }) {
  return (
    <div
      className="next-piece"
      style={{ "--next-panel": `url(${theme.resolveAsset(theme.ui.nextPieceSlot)})` } as React.CSSProperties}
      aria-label={`Next: ${level.display_name}`}
    >
      <img src={theme.resolveAsset(level.icon)} alt="" draggable={false} />
      <span>Next</span>
    </div>
  );
}

function GameModal({
  theme,
  snapshot,
  currentLevel,
  settingsOpen,
  onClose,
  onRestart,
  onThemeChange
}: {
  theme: GameTheme;
  snapshot: GameSnapshot;
  currentLevel: MergeLevelDefinition;
  settingsOpen: boolean;
  onClose: () => void;
  onRestart: () => void;
  onThemeChange: (themeId: string) => void;
}) {
  const title = snapshot.gameOver ? "Game Over" : "Settings";

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="game-modal"
        style={{ "--modal-panel": `url(${theme.resolveAsset(theme.ui.modalPanel)})` } as React.CSSProperties}
      >
        <button className="modal-close" type="button" aria-label="Close" onClick={onClose}>
          <img src={theme.resolveAsset(theme.ui.buttons.close)} alt="" draggable={false} />
        </button>
        <h2>{title}</h2>

        {snapshot.gameOver ? (
          <>
            <div className="modal-score">
              <span>Score</span>
              <strong>{snapshot.score.toLocaleString()}</strong>
            </div>
            <div className="modal-current">
              <img src={theme.resolveAsset(currentLevel.icon)} alt="" draggable={false} />
              <span>{currentLevel.display_name}</span>
            </div>
          </>
        ) : (
          <label className="modal-select" htmlFor="modal-theme-select">
            <span>Theme</span>
            <select
              id="modal-theme-select"
              value={theme.id}
              disabled={themes.length === 1}
              onChange={(event) => onThemeChange(event.target.value)}
            >
              {themes.map((availableTheme) => (
                <option value={availableTheme.id} key={availableTheme.id}>
                  {availableTheme.name}
                </option>
              ))}
            </select>
          </label>
        )}

        <button className="modal-action" type="button" onClick={onRestart}>
          <img src={theme.resolveAsset(theme.ui.buttons.restart)} alt="" draggable={false} />
          <span>Restart</span>
        </button>
      </div>
    </div>
  );
}
