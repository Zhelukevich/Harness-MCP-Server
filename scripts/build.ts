import { cp } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const projectDirectory = new URL('../', import.meta.url);
const serverEntryPath = fileURLToPath(new URL('server.ts', projectDirectory));
const serverOutputPath = fileURLToPath(
  new URL('dist/server.mjs', projectDirectory),
);
const sourceKitDirectory = new URL('kit/', projectDirectory);
const outputKitDirectory = new URL('dist/kit/', projectDirectory);

await build({
  entryPoints: [serverEntryPath],
  outfile: serverOutputPath,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node20',
  sourcemap: true,
});

await cp(sourceKitDirectory, outputKitDirectory, {
  recursive: true,
});
