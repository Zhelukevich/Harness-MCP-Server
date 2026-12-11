import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { ToolDefinition, ToolResult } from './types.js';

function createTestClient(serverEntry: string) {
  const serverArguments = serverEntry.endsWith('.ts')
    ? ['--import', 'tsx', serverEntry]
    : [serverEntry];
  const serverProcess = spawn(process.execPath, serverArguments);
  const outputReader = createInterface({ input: serverProcess.stdout });
  const responseLines = outputReader[Symbol.asyncIterator]();
  let nextRequestId = 0;

  async function request<T>(
    method: string,
    params: Record<string, unknown> = {},
  ): Promise<T> {
    const requestId = ++nextRequestId;
    serverProcess.stdin.write(
      JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params }) + '\n',
    );
    const responseLine = await responseLines.next();
    assert.equal(
      responseLine.done,
      false,
      'Server closed stdout before responding',
    );
    const response = JSON.parse(responseLine.value as string) as {
      id: number;
      result: T;
      error?: { message: string };
    };
    assert.equal(response.id, requestId);
    assert.equal(response.error, undefined, response.error?.message);
    return response.result;
  }

  function callTool(
    toolName: string,
    toolArguments: Record<string, unknown> = {},
  ): Promise<ToolResult> {
    return request<ToolResult>('tools/call', {
      name: toolName,
      arguments: toolArguments,
    });
  }

  function close(): void {
    serverProcess.stdin.end();
    outputReader.close();
    serverProcess.kill();
  }

  return { request, callTool, close };
}

function parseToolOutput<T>(result: ToolResult): T {
  assert.ok(!result.isError, result.content[0].text);
  return JSON.parse(result.content[0].text) as T;
}

for (const serverEntry of ['server.ts', 'dist/server.mjs']) {
  test(
    `stdio workflow and gates (${serverEntry})`,
    { timeout: 10_000 },
    async () => {
      const client = createTestClient(serverEntry);
      try {
        const initialization = await client.request<{
          protocolVersion: string;
        }>('initialize', {
          protocolVersion: '2025-06-18',
        });
        assert.equal(initialization.protocolVersion, '2025-06-18');

        const listedTools = await client.request<{ tools: ToolDefinition[] }>(
          'tools/list',
        );
        assert.equal(listedTools.tools.length, 8);

        const { session_id: sessionId } = parseToolOutput<{
          session_id: string;
        }>(await client.callTool('start_harness', { project_type: 'new' }));
        const sessionArguments = { session_id: sessionId };
        assert.ok(
          (await client.callTool('get_implementation_kit', sessionArguments))
            .isError,
        );
        assert.ok(
          (
            await client.callTool('propose_plan', {
              ...sessionArguments,
              plan: 'test',
            })
          ).isError,
        );

        await client.callTool('confirm_stack', {
          ...sessionArguments,
          stack: 'Go',
          user_confirmation: 'yes',
        });
        await client.callTool('propose_plan', {
          ...sessionArguments,
          plan: 'minimal',
        });
        assert.ok(
          (await client.callTool('get_implementation_kit', sessionArguments))
            .isError,
        );
        await client.callTool('approve_plan', {
          ...sessionArguments,
          user_confirmation: 'yes',
        });

        const implementationKit = parseToolOutput<{
          stack: string;
          plan: string;
          files: Record<string, string>;
        }>(await client.callTool('get_implementation_kit', sessionArguments));
        assert.equal(implementationKit.stack, 'Go');
        assert.equal(implementationKit.plan, 'minimal');
        assert.ok(implementationKit.files['harness-kit-reference/rubric.md']);

        const listedRoles = parseToolOutput<{
          skills: string[];
          agents: string[];
        }>(await client.callTool('list_roles'));
        assert.ok(listedRoles.skills.length > 0);
        assert.ok(listedRoles.agents.length > 0);
        const role = await client.callTool('get_role', {
          kind: 'skill',
          name: listedRoles.skills[0],
        });
        assert.ok(!role.isError);
        assert.ok(role.content[0].text.length > 0);
        const rubric = await client.callTool('get_rubric');
        assert.equal(
          rubric.content[0].text,
          implementationKit.files['harness-kit-reference/rubric.md'],
        );

        assert.equal(
          (
            await client.request<{ protocolVersion: string }>('initialize', {
              protocolVersion: 'unsupported',
            })
          ).protocolVersion,
          '2025-06-18',
        );
        assert.deepEqual(await client.request('ping'), {});
        assert.ok((await client.callTool('unknown_tool')).isError);
        assert.ok((await client.callTool('start_harness', {})).isError);
        assert.ok(
          (await client.callTool('start_harness', { project_type: 1 })).isError,
        );
        assert.ok(
          (await client.callTool('start_harness', { project_type: 'invalid' }))
            .isError,
        );
        assert.ok(
          (
            await client.callTool('get_role', {
              kind: 'skill',
              name: '../../etc/passwd',
            })
          ).isError,
        );

        await client.callTool('confirm_stack', {
          ...sessionArguments,
          stack: 'TypeScript',
          user_confirmation: 'yes',
        });
        assert.ok(
          (await client.callTool('get_implementation_kit', sessionArguments))
            .isError,
        );
        assert.ok(
          (
            await client.callTool('approve_plan', {
              ...sessionArguments,
              user_confirmation: 'yes',
            })
          ).isError,
        );
      } finally {
        client.close();
      }
    },
  );
}
