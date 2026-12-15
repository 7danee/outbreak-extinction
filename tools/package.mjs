// Build a ready-to-drop release zip:  release/outbreak-extinction.zip
// The zip contains a single "outbreak-extinction/" folder so `ensure outbreak-extinction`
// works right after extracting into the server's resources directory.
//
//   npm run package   (builds everything first)
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const NAME = 'outbreak-extinction';
const outDir = join(root, 'release');
const stage = join(outDir, NAME);
const zip = join(outDir, `${NAME}.zip`);

for (const rel of ['dist/client.js', 'dist/server.js', 'web/dist/index.html']) {
  if (!existsSync(join(root, rel))) {
    console.error(`[package] missing ${rel} — run "npm run build:all" first.`);
    process.exit(1);
  }
}

rmSync(outDir, { recursive: true, force: true });
mkdirSync(join(stage, 'web'), { recursive: true });

cpSync(join(root, 'fxmanifest.lua'), join(stage, 'fxmanifest.lua'));
cpSync(join(root, 'dist'), join(stage, 'dist'), { recursive: true });
cpSync(join(root, 'web/dist'), join(stage, 'web/dist'), { recursive: true });
cpSync(join(root, 'web-load'), join(stage, 'web-load'), { recursive: true });
cpSync(join(root, 'sql'), join(stage, 'sql'), { recursive: true });
for (const f of ['README.md', 'LICENSE']) cpSync(join(root, f), join(stage, f));

// Windows ships bsdtar (zip-capable) in System32; elsewhere use `zip`.
function zipFolder(folder, target) {
  const res =
    process.platform === 'win32'
      ? spawnSync('C:\\Windows\\System32\\tar.exe', ['-a', '-c', '-f', target, '-C', outDir, folder], {
          stdio: 'inherit',
        })
      : spawnSync('zip', ['-rq', target, folder], { cwd: outDir, stdio: 'inherit' });
  if (res.status !== 0) {
    console.error(`[package] zipping ${folder} failed.`);
    process.exit(1);
  }
  console.log(`[package] ${target}`);
}

zipFolder(NAME, zip);

// Brand kit (logos, server icon, server-list banner) as a second asset.
const BRAND = `${NAME}-brandkit`;
if (existsSync(join(root, 'media/brand'))) {
  cpSync(join(root, 'media/brand'), join(outDir, BRAND), { recursive: true });
  cpSync(join(root, 'LICENSE'), join(outDir, BRAND, 'LICENSE'));
  zipFolder(BRAND, join(outDir, `${BRAND}.zip`));
}
