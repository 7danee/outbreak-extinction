// Copy the built runtime into a FiveM server's resources folder (dev helper).
//
//   npm run deploy            builds everything, then copies
//
// Target folder (first match wins):
//   1. env OBEXT_DEST="C:/fxserver/resources/outbreak-extinction"
//   2. deploy.local.json  { "dest": "C:/fxserver/resources/outbreak-extinction" }  (gitignored)
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));

function resolveDest() {
  if (process.env.OBEXT_DEST) return process.env.OBEXT_DEST;
  const local = join(root, 'deploy.local.json');
  if (existsSync(local)) {
    try {
      const { dest } = JSON.parse(readFileSync(local, 'utf8'));
      if (dest) return dest;
    } catch {
      /* fall through */
    }
  }
  return null;
}

const DEST = resolveDest();
if (!DEST) {
  console.error(
    '[deploy] no target set. Use OBEXT_DEST=<path> or create deploy.local.json with { "dest": "<path>" }.',
  );
  process.exit(1);
}

for (const rel of ['dist', 'web/dist']) {
  if (!existsSync(join(root, rel))) {
    console.error(`[deploy] missing ${rel} — run "npm run build:all" first.`);
    process.exit(1);
  }
}

// Wipe only the code/ui we own (keep nothing stale), then copy fresh.
for (const rel of ['dist', 'web/dist', 'web-load', 'sql']) {
  const target = join(DEST, rel);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}
mkdirSync(join(DEST, 'web'), { recursive: true });

cpSync(join(root, 'fxmanifest.lua'), join(DEST, 'fxmanifest.lua'));
cpSync(join(root, 'dist'), join(DEST, 'dist'), { recursive: true });
cpSync(join(root, 'web/dist'), join(DEST, 'web/dist'), { recursive: true });
cpSync(join(root, 'web-load'), join(DEST, 'web-load'), { recursive: true });
cpSync(join(root, 'sql'), join(DEST, 'sql'), { recursive: true });
for (const f of ['README.md', 'LICENSE']) {
  if (existsSync(join(root, f))) cpSync(join(root, f), join(DEST, f));
}

console.log(`[deploy] copied runtime -> ${DEST}`);
