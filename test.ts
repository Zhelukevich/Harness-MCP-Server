import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { ToolDefinition, ToolResult } from './types.js';

for (const entry of ['server.ts', 'dist/server.mjs']) {
  test(`stdio workflow and gates (${entry})`, async () => {
    const p = spawn(
      process.execPath,
      entry.endsWith('.ts') ? ['--import', 'tsx', entry] : [entry],
    );
    const lines = createInterface({ input: p.stdout })[Symbol.asyncIterator]();
    let id = 0;
    async function req<T>(
      method: string,
      params: Record<string, unknown> = {},
    ): Promise<T> {
      p.stdin.write(
        JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }) + '\n',
      );
      const line = await lines.next();
      assert.equal(line.done, false, 'Server closed stdout before responding');
      const response = JSON.parse(line.value as string) as { result: T };
      return response.result;
    }
    async function call(
      name: string,
      args: Record<string, string> = {},
    ): Promise<ToolResult> {
      return req<ToolResult>('tools/call', { name, arguments: args });
    }
    const data = <T>(r: ToolResult): T => JSON.parse(r.content[0].text) as T;
    try {
      assert.equal(
        (
          await req<{ protocolVersion: string }>('initialize', {
            protocolVersion: '2025-06-18',
          })
        ).protocolVersion,
        '2025-06-18',
      );
      assert.equal(
        (await req<{ tools: ToolDefinition[] }>('tools/list')).tools.length,
        8,
      );
      const session_id = data<{ session_id: string }>(
        await call('start_harness', { project_type: 'new' }),
      ).session_id;
      assert.ok((await call('get_implementation_kit', { session_id })).isError);
      assert.ok(
        (await call('propose_plan', { session_id, plan: 'test' })).isError,
      );
      await call('confirm_stack', {
        session_id,
        stack: 'Go',
        user_confirmation: 'yes',
      });
      await call('propose_plan', { session_id, plan: 'minimal' });
      assert.ok((await call('get_implementation_kit', { session_id })).isError);
      await call('approve_plan', { session_id, user_confirmation: 'yes' });
      assert.equal(
        data<{ stack: string }>(
          await call('get_implementation_kit', { session_id }),
        ).stack,
        'Go',
      );
      assert.ok(
        (await call('get_role', { kind: 'skill', name: '../../etc/passwd' }))
          .isError,
      );
    } finally {
      p.stdin.end();
      p.kill();
    }
  });
}
