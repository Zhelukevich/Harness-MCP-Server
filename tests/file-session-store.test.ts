import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createFileSessionStore } from '../src/harness/file-session-store.js';

test('a failed replacement cleans up the temporary session file', async context => {
  const directory = await mkdtemp(join(tmpdir(), 'harness-store-'));
  context.after(() => rm(directory, { recursive: true, force: true }));
  const id = randomUUID();
  const target = id + '.json';
  await mkdir(join(directory, target));
  const store = createFileSessionStore(directory);

  assert.throws(() => store.set(id, { phase: 'discovery' }), /Could not save session/);
  assert.deepEqual(await readdir(directory), [target]);
});
