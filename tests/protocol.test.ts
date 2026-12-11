import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { PassThrough, Readable, Writable } from 'node:stream';
import { createRequestDispatcher } from '../src/protocol/dispatcher.js';
import { runStdio } from '../src/transport/stdio.js';
import { createTestClient } from './helpers/stdio-client.js';

for (const entry of ['../server.ts', '../dist/server.mjs']) {
  test(
    `stdio protocol errors and notifications (${entry})`,
    { timeout: 10_000 },
    async context => {
      const client = createTestClient(
        fileURLToPath(new URL(entry, import.meta.url)),
      );
      context.after(() => client.close());

      client.sendLine(
        JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      );
      assert.deepEqual(await client.request('ping'), {});

      client.sendLine('{');
      const parseFailure = await client.readResponse();
      assert.equal(parseFailure.jsonrpc, '2.0');
      assert.equal(parseFailure.id, null);
      assert.equal(parseFailure.error?.code, -32700);
      assert.equal(typeof parseFailure.error?.message, 'string');

      client.sendLine(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 'unknown-method',
          method: 'unsupported',
        }),
      );
      const unknownMethod = await client.readResponse();
      assert.equal(unknownMethod.id, 'unknown-method');
      assert.deepEqual(unknownMethod.error, {
        code: -32601,
        message: 'Method not found',
      });
      assert.deepEqual(await client.request('ping'), {});
    },
  );
}

test('transport accepts injected streams and preserves response IDs', async () => {
  const input = Readable.from([
    '{"jsonrpc":"2.0","method":"notifications/initialized"}\n',
    '{"jsonrpc":"2.0","id":0,"method":"ping"}\r\n',
    '{"jsonrpc":"2.0","id":null,"method":"ping"}\n',
  ]);
  const output = new PassThrough();
  const dispatchRequest = createRequestDispatcher({
    list: () => [],
    execute: () => {
      throw Error('Unexpected tool call');
    },
  });
  await runStdio({ input, output, dispatchRequest });
  assert.equal(
    output.read().toString(),
    '{"jsonrpc":"2.0","id":0,"result":{}}\n' +
      '{"jsonrpc":"2.0","id":null,"result":{}}\n',
  );
});

test('unexpected handler errors remain JSON-RPC errors', async () => {
  let response = '';
  const output = new Writable({
    write(chunk, encoding, callback) {
      response += String(chunk);
      callback();
    },
  });
  await runStdio({
    input: Readable.from(['{"id":5,"method":"ping"}\n']),
    output,
    dispatchRequest: () => {
      throw Error('Handler failed');
    },
  });
  assert.deepEqual(JSON.parse(response), {
    jsonrpc: '2.0',
    id: 5,
    error: { code: -32603, message: 'Handler failed' },
  });
});
