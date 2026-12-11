import { createInterface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';
import type { RequestDispatcher, RpcRequest } from '../protocol/types.js';

export interface StdioOptions {
  input: Readable;
  output: Writable;
  dispatchRequest: RequestDispatcher;
}

export async function runStdio({
  input,
  output,
  dispatchRequest,
}: StdioOptions): Promise<void> {
  const inputLines = createInterface({ input, crlfDelay: Infinity });

  function sendResponse(response: unknown): void {
    output.write(JSON.stringify(response) + '\n');
  }

  try {
    for await (const line of inputLines) {
      let request: RpcRequest | undefined;
      try {
        request = JSON.parse(line) as RpcRequest;
        if (!Object.hasOwn(request, 'id')) continue;
        const result = dispatchRequest(request);
        sendResponse({ jsonrpc: '2.0', id: request.id, result });
      } catch (caughtError) {
        const error: Error & { code?: number } =
          caughtError instanceof Error
            ? caughtError
            : new Error(String(caughtError));
        sendResponse({
          jsonrpc: '2.0',
          id: request?.id ?? null,
          error: {
            code: error.code ?? (request ? -32603 : -32700),
            message: error.message,
          },
        });
      }
    }
  } finally {
    inputLines.close();
  }
}
