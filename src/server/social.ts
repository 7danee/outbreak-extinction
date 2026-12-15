// Crews + friends. Crews live in their own table; the player's crew tag is kept
// on the player row. Friends are a small JSON list on the player.
import type { RowDataPacket } from 'mysql2';
import { Net } from '../shared/events';
import type { CrewInfo, CrewSummary, FriendInfo } from '../shared/types';
import { execute, isEnabled, query } from './db';
import {
  allLoadedSources,
  ensurePlayer,
  getLoadedByIdentifier,
  getPlayer,
  markDirty,
  savePlayer,
} from './players';

function notify(src: number, type: 'info' | 'success' | 'error', message: string): void {
  emitNet(Net.notify, src, { type, message });
}

function normalizeTag(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
}

// ---------------------------------------------------------------------------
// Crews
// ---------------------------------------------------------------------------
interface CrewRow extends RowDataPacket {
  tag: string;
  name: string;
  owner_id: string;
}
interface MemberRow extends RowDataPacket {
  identifier: string;
  name: string;
  level: number;
}
interface CrewCountRow extends RowDataPacket {
  tag: string;
  name: string;
  n: number;
}

async function crewInfo(src: number): Promise<CrewInfo | null> {
  const p = getPlayer(src) ?? (await ensurePlayer(src));
  const tag = p.identity.crew;
  if (!tag || !isEnabled()) return null;

  const crewRows = await query<CrewRow>('SELECT * FROM crews WHERE tag = ?', [tag]);
  if (crewRows.length === 0) return null;
  const crew = crewRows[0];

  const members = await query<MemberRow>(
    'SELECT identifier, name, level FROM players WHERE crew = ? ORDER BY level DESC LIMIT 100',
    [tag],
  );

  return {
    tag: crew.tag,
    name: crew.name,
    isOwner: crew.owner_id === p.identifier,
    memberCount: members.length,
    members: members.map((m) => ({
      name: m.name,
      level: m.level,
      online: !!getLoadedByIdentifier(m.identifier),
    })),
  };
}

async function crewList(): Promise<CrewSummary[]> {
  if (!isEnabled()) return [];
  const rows = await query<CrewCountRow>(
    `SELECT c.tag, c.name, COUNT(p.identifier) AS n
       FROM crews c LEFT JOIN players p ON p.crew = c.tag
      GROUP BY c.tag, c.name
      ORDER BY n DESC LIMIT 50`,
  );
  return rows.map((r) => ({ tag: r.tag, name: r.name, memberCount: Number(r.n) }));
}

async function pushCrew(src: number): Promise<void> {
  emitNet(Net.crewSync, src, { crew: await crewInfo(src), crews: await crewList() });
}

export async function requestCrew(src: number): Promise<void> {
  await pushCrew(src);
}

export async function createCrew(src: number, rawTag: string, rawName: string): Promise<void> {
  if (!isEnabled()) {
    notify(src, 'error', 'Crews need the database.');
    return;
  }
  const p = await ensurePlayer(src);
  if (p.identity.crew) {
    notify(src, 'error', 'Leave your current crew first.');
    return;
  }
  const tag = normalizeTag(rawTag);
  const name = rawName.trim().slice(0, 24);
  if (tag.length < 2 || name.length < 2) {
    notify(src, 'error', 'Tag needs 2-8 letters/digits and a name.');
    return;
  }
  const exists = await query<CrewRow>('SELECT tag FROM crews WHERE tag = ?', [tag]);
  if (exists.length > 0) {
    notify(src, 'error', `Tag [${tag}] is taken.`);
    return;
  }

  await execute('INSERT INTO crews (tag, name, owner_id) VALUES (?,?,?)', [tag, name, p.identifier]);
  p.identity.crew = tag;
  markDirty(src);
  await savePlayer(src);
  emitNet(Net.identitySync, src, p.identity);
  notify(src, 'success', `Crew [${tag}] ${name} created.`);
  await pushCrew(src);
}

export async function joinCrew(src: number, rawTag: string): Promise<void> {
  if (!isEnabled()) return;
  const p = await ensurePlayer(src);
  if (p.identity.crew) {
    notify(src, 'error', 'Leave your current crew first.');
    return;
  }
  const tag = normalizeTag(rawTag);
  const crew = await query<CrewRow>('SELECT * FROM crews WHERE tag = ?', [tag]);
  if (crew.length === 0) {
    notify(src, 'error', 'That crew does not exist.');
    return;
  }
  p.identity.crew = tag;
  markDirty(src);
  await savePlayer(src);
  emitNet(Net.identitySync, src, p.identity);
  notify(src, 'success', `Joined [${tag}] ${crew[0].name}.`);
  await pushCrew(src);
}

/** Push a fresh crew snapshot to every online member of a tag. */
async function pushCrewToTag(tag: string): Promise<void> {
  for (const s of allLoadedSources()) {
    if (getPlayer(s)?.identity.crew === tag) await pushCrew(s);
  }
}

export async function renameCrew(src: number, rawName: string): Promise<void> {
  if (!isEnabled()) return;
  const p = await ensurePlayer(src);
  const tag = p.identity.crew;
  if (!tag) return;
  const crew = await query<CrewRow>('SELECT * FROM crews WHERE tag = ?', [tag]);
  if (crew.length === 0) return;
  if (crew[0].owner_id !== p.identifier) {
    notify(src, 'error', 'Only the crew owner can rename it.');
    return;
  }
  const name = rawName.trim().slice(0, 24);
  if (name.length < 2) {
    notify(src, 'error', 'Crew name too short.');
    return;
  }
  await execute('UPDATE crews SET name = ? WHERE tag = ?', [name, tag]);
  notify(src, 'success', `Crew renamed to ${name}.`);
  await pushCrewToTag(tag);
}

export async function kickMember(src: number, memberName: string): Promise<void> {
  if (!isEnabled()) return;
  const p = await ensurePlayer(src);
  const tag = p.identity.crew;
  if (!tag) return;
  const crew = await query<CrewRow>('SELECT * FROM crews WHERE tag = ?', [tag]);
  if (crew.length === 0) return;
  if (crew[0].owner_id !== p.identifier) {
    notify(src, 'error', 'Only the crew owner can kick members.');
    return;
  }
  const wanted = memberName.trim().toLowerCase();
  const rows = await query<MemberRow>('SELECT identifier, name, level FROM players WHERE crew = ?', [
    tag,
  ]);
  const target = rows.find((r) => r.name.toLowerCase() === wanted);
  if (!target) {
    notify(src, 'error', 'No such member.');
    return;
  }
  if (target.identifier === p.identifier) {
    notify(src, 'error', 'You cannot kick yourself — use Leave.');
    return;
  }
  const online = getLoadedByIdentifier(target.identifier);
  if (online) {
    online.identity.crew = null;
    markDirty(online.src);
    await savePlayer(online.src);
    emitNet(Net.identitySync, online.src, online.identity);
    notify(online.src, 'info', `You were removed from [${tag}].`);
    await pushCrew(online.src);
  } else {
    await execute('UPDATE players SET crew = NULL WHERE identifier = ?', [target.identifier]);
  }
  notify(src, 'success', `Kicked ${target.name}.`);
  await pushCrewToTag(tag);
}

export async function leaveCrew(src: number): Promise<void> {
  const p = await ensurePlayer(src);
  if (!p.identity.crew) return;
  const oldTag = p.identity.crew;
  p.identity.crew = null;
  markDirty(src);
  await savePlayer(src);

  // Delete the crew if it is now empty.
  if (isEnabled()) {
    const remaining = await query<MemberRow>(
      'SELECT identifier FROM players WHERE crew = ? LIMIT 1',
      [oldTag],
    );
    if (remaining.length === 0) await execute('DELETE FROM crews WHERE tag = ?', [oldTag]);
  }

  emitNet(Net.identitySync, src, p.identity);
  notify(src, 'info', `Left [${oldTag}].`);
  await pushCrew(src);
}

// ---------------------------------------------------------------------------
// Friends
// ---------------------------------------------------------------------------
interface FriendLevelRow extends RowDataPacket {
  identifier: string;
  name: string;
  level: number;
}

async function friendsInfo(src: number): Promise<FriendInfo[]> {
  const p = getPlayer(src) ?? (await ensurePlayer(src));
  if (p.friends.length === 0) return [];

  const levels = new Map<string, { name: string; level: number }>();
  if (isEnabled()) {
    const ids = p.friends.map((f) => f.id);
    const placeholders = ids.map(() => '?').join(',');
    const rows = await query<FriendLevelRow>(
      `SELECT identifier, name, level FROM players WHERE identifier IN (${placeholders})`,
      ids,
    );
    for (const r of rows) levels.set(r.identifier, { name: r.name, level: r.level });
  }

  return p.friends.map((f) => {
    const live = getLoadedByIdentifier(f.id);
    const db = levels.get(f.id);
    return {
      id: f.id,
      name: live?.identity.name ?? db?.name ?? f.name,
      level: live?.identity.level ?? db?.level ?? 0,
      online: !!live,
    };
  });
}

async function pushFriends(src: number): Promise<void> {
  emitNet(Net.friendsSync, src, await friendsInfo(src));
}

export async function requestFriends(src: number): Promise<void> {
  await pushFriends(src);
}

export async function addFriend(src: number, targetName: string): Promise<void> {
  const p = await ensurePlayer(src);
  const wanted = targetName.trim().toLowerCase();
  if (!wanted) return;

  // Match an online player by name.
  let match: { id: string; name: string } | null = null;
  for (const s of allLoadedSources()) {
    if (s === src) continue;
    const other = getPlayer(s);
    if (other && other.identity.name.toLowerCase() === wanted) {
      match = { id: other.identifier, name: other.identity.name };
      break;
    }
  }
  if (!match) {
    notify(src, 'error', 'No online player with that name.');
    return;
  }
  if (p.friends.some((f) => f.id === match!.id)) {
    notify(src, 'error', 'Already on your friend list.');
    return;
  }
  p.friends.push(match);
  markDirty(src);
  notify(src, 'success', `Added ${match.name}.`);
  await pushFriends(src);
}

export async function removeFriend(src: number, id: string): Promise<void> {
  const p = await ensurePlayer(src);
  const before = p.friends.length;
  p.friends = p.friends.filter((f) => f.id !== id);
  if (p.friends.length !== before) {
    markDirty(src);
    await pushFriends(src);
  }
}
