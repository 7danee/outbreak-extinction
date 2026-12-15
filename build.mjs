// esbuild bundler for the FiveM client & server scripts.
// NUI (React) is built separately with Vite under web/.
import { build, context } from 'esbuild';

const watch = process.argv.includes('--watch');

/** @type {import('esbuild').BuildOptions} */
const common = {
  bundle: true,
  minify: !watch,
  sourcemap: watch ? 'inline' : false,
  logLevel: 'info',
  legalComments: 'none',
  // FiveM runtimes provide natives as globals; nothing to shim.
  charset: 'utf8',
};

const targets = [
  {
    ...common,
    entryPoints: ['src/client/index.ts'],
    outfile: 'dist/client.js',
    platform: 'browser',
    target: ['es2021'],
    format: 'iife',
  },
  {
    ...common,
    entryPoints: ['src/server/index.ts'],
    outfile: 'dist/server.js',
    platform: 'node',
    target: ['node16'],
    format: 'iife',
  },
];

if (watch) {
  const ctxs = await Promise.all(targets.map((t) => context(t)));
  await Promise.all(ctxs.map((c) => c.watch()));
  console.log('[build] watching client & server…');
} else {
  await Promise.all(targets.map((t) => build(t)));
  console.log('[build] client & server bundled → dist/');
}
