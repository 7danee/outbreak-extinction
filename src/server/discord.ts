// Discord integration: read the player's Discord id from their FiveM identifiers
// and (optionally) resolve their avatar via the Discord API.
//
// Set a bot token in server.cfg to enable avatars:
//   set obext_discord_token "YOUR_BOT_TOKEN"
// Without it, the Discord id is still stored; the avatar just stays null.
//
// The bundled server runtime is Node (mysql2 works), so we use node:https for the
// API call — the FiveM `PerformHttpRequest` helper is not exposed here.
import https from 'node:https';

let warnedNoToken = false;

/** The player's Discord id (numeric string) or null if not present. */
export function resolveDiscordId(src: number): string | null {
  const id = GetPlayerIdentifierByType(String(src), 'discord');
  if (id && id.startsWith('discord:')) return id.slice('discord:'.length);
  return null;
}

/** Resolve a Discord avatar URL via the API. Calls back with a URL or null. */
export function fetchDiscordAvatar(discordId: string, cb: (url: string | null) => void): void {
  // Accept the token with or without a leading "Bot " prefix.
  const token = (GetConvar('obext_discord_token', '') || '').trim().replace(/^Bot\s+/i, '');
  if (!token) {
    // Optional feature — say it once, then stay quiet.
    if (!warnedNoToken) {
      warnedNoToken = true;
      console.log('^3[outbreak-extinction]^7 discord avatars disabled (no obext_discord_token set).');
    }
    cb(null);
    return;
  }
  if (!/^\d{5,25}$/.test(discordId)) {
    cb(null);
    return;
  }

  const req = https.request(
    {
      hostname: 'discord.com',
      path: `/api/v10/users/${discordId}`,
      method: 'GET',
      headers: {
        Authorization: `Bot ${token}`,
        'User-Agent': 'OutbreakExtinction/1.0 (FiveM resource)',
      },
    },
    (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        try {
          if (res.statusCode === 200 && body) {
            const user = JSON.parse(body) as { avatar?: string | null };
            if (user.avatar) {
              const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
              cb(`https://cdn.discordapp.com/avatars/${discordId}/${user.avatar}.${ext}?size=128`);
              return;
            }
          } else {
            console.log(
              `^1[outbreak-extinction]^7 discord API status ${res.statusCode}: ${body.slice(0, 200)}`,
            );
          }
        } catch (e) {
          console.log(`^1[outbreak-extinction]^7 discord parse error: ${String(e)}`);
        }
        cb(null);
      });
    },
  );
  req.on('error', (e) => {
    console.log(`^1[outbreak-extinction]^7 discord http error: ${String(e)}`);
    cb(null);
  });
  req.end();
}
