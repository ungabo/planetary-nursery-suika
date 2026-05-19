import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  type PointerEvent
} from "react";
import { SuikaEngine } from "./SuikaEngine";
import type { GameCanvasHandle, GameSnapshot } from "./types";
import type { GameTheme } from "../themes";

interface GameCanvasProps {
  theme: GameTheme;
  onSnapshot: (snapshot: GameSnapshot) => void;
}

export const GameCanvas = forwardRef<GameCanvasHandle, GameCanvasProps>(
  ({ theme, onSnapshot }, ref) => {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const engineRef = useRef<SuikaEngine | null>(null);

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) {
        return undefined;
      }

      const engine = new SuikaEngine(canvas, theme, onSnapshot);
      engineRef.current = engine;
      engine.start();

      return () => {
        engine.dispose();
        engineRef.current = null;
      };
    }, [theme, onSnapshot]);

    useEffect(() => {
      const handleKeyDown = (event: KeyboardEvent) => {
        const engine = engineRef.current;
        if (!engine) {
          return;
        }

        if (event.key === "ArrowLeft") {
          engine.nudgeDropX(-34);
          event.preventDefault();
        }

        if (event.key === "ArrowRight") {
          engine.nudgeDropX(34);
          event.preventDefault();
        }

        if (event.key === " " || event.key === "Enter") {
          engine.dropCurrent();
          event.preventDefault();
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        reset: () => engineRef.current?.reset(),
        togglePause: () => engineRef.current?.togglePause() ?? false,
        setPaused: (paused: boolean) => engineRef.current?.setPaused(paused),
        toggleMuted: () => engineRef.current?.toggleMuted() ?? false,
        setMuted: (muted: boolean) => engineRef.current?.setMuted(muted),
        nudgeDropX: (delta: number) => engineRef.current?.nudgeDropX(delta),
        dropCurrent: () => engineRef.current?.dropCurrent()
      }),
      []
    );

    const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
      engineRef.current?.setDropXFromClient(event.clientX);
    };

    const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
      event.currentTarget.focus();
      engineRef.current?.setDropXFromClient(event.clientX);
      engineRef.current?.dropCurrent();
    };

    return (
      <canvas
        ref={canvasRef}
        className="game-canvas"
        aria-label={`${theme.name} merge game board`}
        tabIndex={0}
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
      />
    );
  }
);

GameCanvas.displayName = "GameCanvas";
