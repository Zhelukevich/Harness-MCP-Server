import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import type { ToolResult } from '../../src/protocol/types.js';

interface TestResponse<T> {
  jsonrpc: '2.0';
  id: string | number | null;
  result?: T;
  error?: { code: number; message: string };
}

export function createTestClient(
  serverEntry: string,
  workingDirectory?: string,
  sessionDirectory?: string,
) {
  const serverArguments = serverEntry.endsWith('.ts')
    ? ['--import', import.meta.resolve('tsx'), serverEntry]
    : [serverEntry];
  const serverProcess = spawn(process.execPath, serverArguments, {
    cwd: workingDirectory,
    env: { ...process.env, HARNESS_SESSION_DIR: sessionDirectory },
  });
  const outputReader = createInterface({ input: serverProcess.stdout });
  const responseLines = outputReader[Symbol.asyncIterator]();
  const processClosed = new Promise<void>(resolve =>
    serverProcess.once('close', () => resolve()),
  );
  let nextRequestId = 0;
  let processDiagnostics = '';

  serverProcess.stderr.setEncoding('utf8');
  serverProcess.stderr.on('data', (text: string) => {
    processDiagnostics += text;
  });
  serverProcess.on('error', error => {
    processDiagnostics += error.message;
    outputReader.close();
  });

  function sendLine(line: string): void {
    serverProcess.stdin.write(line + '\n');
  }

  async function readResponse<T = unknown>(): Promise<TestResponse<T>> {
    const responseLine = await responseLines.next();
    assert.equal(
      responseLine.done,
      false,
      `Server closed stdout before responding: ${processDiagnostics}`,
    );
    return JSON.parse(responseLine.value as string) as TestResponse<T>;
  }

  async function request<T>(
    method: string,
    params: Record<string, unknown> = {},
  ): Promise<T> {
    const requestId = ++nextRequestId;
    sendLine(JSON.stringify({ jsonrpc: '2.0', id: requestId, method, params }));
    const response = await readResponse<T>();
    assert.equal(response.jsonrpc, '2.0');
    assert.equal(response.id, requestId);
    assert.equal(response.error, undefined, response.error?.message);
    return response.result as T;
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

  async function close(): Promise<void> {
    serverProcess.stdin.end();
    outputReader.close();
    serverProcess.kill();
    await processClosed;
  }

  return { request, callTool, sendLine, readResponse, close };
}

export function parseToolOutput<T>(result: ToolResult): T {
  assert.ok(!result.isError, result.content[0].text);
  return JSON.parse(result.content[0].text) as T;
}
