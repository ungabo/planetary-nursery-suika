import { planetaryNurseryTheme } from "./planetaryNursery";
import type { GameTheme } from "./types";

export const themes = [planetaryNurseryTheme] satisfies GameTheme[];

export const getTheme = (themeId: string) =>
  themes.find((theme) => theme.id === themeId) ?? themes[0];

export type { GameTheme, MergeLevelDefinition, Rect } from "./types";
