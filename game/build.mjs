// Baut das Spiel nach ../public/game (von Next.js/Vercel als statische Dateien ausgeliefert).
import * as esbuild from 'esbuild';
import { copyFileSync, mkdirSync } from 'node:fs';

const outdir = new URL('../public/game/', import.meta.url).pathname;
mkdirSync(outdir, { recursive: true });
copyFileSync(new URL('./index.html', import.meta.url).pathname, outdir + 'index.html');

const options = {
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'esm',
  target: 'es2020',
  outfile: outdir + 'game.js',
  legalComments: 'eof',
  logLevel: 'info',
};

if (process.argv.includes('--watch')) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
} else {
  await esbuild.build(options);
}
