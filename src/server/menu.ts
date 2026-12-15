// Leaderboard provider — real data from the players table (top by Ext. Points).
import type { RowDataPacket } from 'mysql2';
import type { LeaderboardEntry } from '../shared/types';
import { isEnabled, query } from './db';

interface LbRow extends RowDataPacket {
  name: string;
  crew: string | null;
  extinction_points: number;
  kills: number;
  deaths: number;
}

export async function getLeaderboard(limit = 100): Promise<LeaderboardEntry[]> {
  if (!isEnabled()) return [];
  const rows = await query<LbRow>(
    `SELECT name, crew, extinction_points, kills, deaths
       FROM players
      ORDER BY extinction_points DESC, kills DESC
      LIMIT ?`,
    [limit],
  );
  return rows.map((r, i) => ({
    rank: i + 1,
    name: r.name,
    crew: r.crew,
    extinctionPoints: r.extinction_points,
    kills: r.kills,
    deaths: r.deaths,
  }));
}
