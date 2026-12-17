import type { Readable, Writable } from 'node:stream';
import { createFileSessionStore } from './harness/file-session-store.js';
import { createSessionService } from './harness/sessions.js';
import { createKitCatalog } from './kit/catalog.js';
import { createRequestDispatcher } from './protocol/dispatcher.js';
import { createToolRegistry } from './tools/registry.js';
import { runStdio } from './transport/stdio.js';

interface ServerOptions {
  kitDirectory: URL;
  sessionDirectory?: string;
  input: Readable;
  output: Writable;
}

export async function startServer({
  kitDirectory,
  sessionDirectory,
  input,
  output,
}: ServerOptions): Promise<void> {
  const catalog = createKitCatalog(kitDirectory);
  const sessions = createSessionService(
    sessionDirectory === undefined
      ? undefined
      : createFileSessionStore(sessionDirectory),
  );
  const registry = createToolRegistry({ catalog, sessions });
  const dispatchRequest = createRequestDispatcher(registry);

  await runStdio({ input, output, dispatchRequest });
}
