// Level / XP curve — shared so client and server agree on the maths.
import { ProgressionConfig } from './config';

/** XP required to advance FROM `level` to `level + 1` (linear curve). */
export function xpForLevel(level: number): number {
  const lvl = Math.max(1, level);
  return ProgressionConfig.baseXp + (lvl - 1) * ProgressionConfig.xpPerLevelStep;
}

export interface XpResult {
  level: number;
  xp: number;
  xpMax: number;
  /** How many levels were gained by this application. */
  gained: number;
}

/**
 * Add XP on top of a (level, xp) pair, rolling over as many levels as needed.
 * Caps at `ProgressionConfig.maxLevel`, where XP is clamped to that level's bar.
 */
export function addXp(level: number, xp: number, amount: number): XpResult {
  const max = ProgressionConfig.maxLevel;
  let lvl = level;
  let cur = xp + Math.max(0, Math.floor(amount));
  let gained = 0;

  while (lvl < max && cur >= xpForLevel(lvl)) {
    cur -= xpForLevel(lvl);
    lvl += 1;
    gained += 1;
  }

  if (lvl >= max) {
    lvl = max;
    cur = Math.min(cur, xpForLevel(max));
  }

  return { level: lvl, xp: cur, xpMax: xpForLevel(lvl), gained };
}
