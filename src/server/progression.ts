// Progression engine — the single place that awards XP / Extinction Points,
// applies level-ups and records combat stats, then persists + live-updates the UI.
import { ProgressionConfig } from '../shared/config';
import { Net } from '../shared/events';
import { addXp } from '../shared/progression';
import type { ZoneType } from '../shared/types';
import { ensurePlayer, markDirty, type PlayerState } from './players';

function pushIdentity(p: PlayerState): void {
  emitNet(Net.identitySync, p.src, p.identity);
}

function pushProfile(p: PlayerState): void {
  emitNet(Net.profileSync, p.src, p.profile);
}

function notify(src: number, type: 'info' | 'success' | 'error', message: string): void {
  emitNet(Net.notify, src, { type, message });
}

/** Grant XP, roll level-ups, reward cash, notify + live-update the hub. */
export async function awardXp(src: number, amount: number, reason?: string): Promise<void> {
  if (amount <= 0) return;
  const p = await ensurePlayer(src);
  const res = addXp(p.identity.level, p.identity.xp, amount);

  p.identity.level = res.level;
  p.identity.xp = res.xp;
  p.identity.xpMax = res.xpMax;

  if (res.gained > 0) {
    const bonus = res.gained * ProgressionConfig.cashPerLevelUp;
    const coins = res.gained * ProgressionConfig.gcoinsPerLevelUp;
    p.identity.cash += bonus;
    p.identity.gcoins += coins;
    notify(
      src,
      'success',
      `Level up! You reached level ${res.level} (+$${bonus.toLocaleString('en-US')}, +${coins} G-Coins).`,
    );
  }

  markDirty(src);
  pushIdentity(p);
  void reason;
}

/** Grant G-Coins (Outstore currency). Silent — the wallet updates live. */
export async function awardGcoins(src: number, amount: number): Promise<void> {
  if (amount <= 0) return;
  const p = await ensurePlayer(src);
  p.identity.gcoins += Math.floor(amount);
  markDirty(src);
  pushIdentity(p);
}

/** Add to the leaderboard score. */
export async function awardExtinctionPoints(src: number, amount: number): Promise<void> {
  if (amount <= 0) return;
  const p = await ensurePlayer(src);
  p.identity.extinctionPoints += Math.floor(amount);
  markDirty(src);
  pushIdentity(p);
}

// ---------------------------------------------------------------------------
// Combat hooks — called by the (future) damage/kill arbiter.
// ---------------------------------------------------------------------------
export async function recordPlayerKill(src: number, zone: ZoneType): Promise<void> {
  const p = await ensurePlayer(src);
  p.profile.kills += 1;
  if (zone === 'redzone') p.profile.killsRedzone += 1;
  else if (zone === 'darkzone') p.profile.killsDarkzone += 1;
  markDirty(src);
  pushProfile(p);

  const dark = zone === 'darkzone';
  await awardXp(src, dark ? ProgressionConfig.xpPerPlayerKillDarkzone : ProgressionConfig.xpPerPlayerKill);
  await awardExtinctionPoints(src, dark ? ProgressionConfig.epPerPlayerKillDarkzone : ProgressionConfig.epPerPlayerKill);
  await awardGcoins(
    src,
    dark ? ProgressionConfig.gcoinsPerPlayerKillDarkzone : ProgressionConfig.gcoinsPerPlayerKill,
  );
}

export async function recordZombieKill(src: number): Promise<void> {
  const p = await ensurePlayer(src);
  p.profile.zombieKills += 1;
  markDirty(src);
  pushProfile(p);
  await awardXp(src, ProgressionConfig.xpPerZombieKill);
  await awardExtinctionPoints(src, ProgressionConfig.epPerZombieKill);
  await awardGcoins(src, ProgressionConfig.gcoinsPerZombieKill);
}

export async function recordDeath(src: number): Promise<void> {
  const p = await ensurePlayer(src);
  p.profile.deaths += 1;
  markDirty(src);
  pushProfile(p);
}
