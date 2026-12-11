export interface ToolResult {
  isError?: boolean;
  content: { type: 'text'; text: string }[];
}

export interface RpcRequest {
  jsonrpc?: '2.0';
  id?: string | number | null;
  method: string;
  params?: {
    protocolVersion?: string;
    name?: string;
    arguments?: unknown;
  };
}

export type RequestDispatcher = (request: RpcRequest) => unknown;
