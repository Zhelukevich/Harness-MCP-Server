import { cp } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const projectRoot = new URL('../', import.meta.url);

await build({
  entryPoints: [fileURLToPath(new URL('server.ts', projectRoot))],
  outfile: fileURLToPath(new URL('dist/server.mjs', projectRoot)),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  sourcemap: true,
});

await cp(new URL('kit/', projectRoot), new URL('dist/kit/', projectRoot), {
  recursive: true,
});
