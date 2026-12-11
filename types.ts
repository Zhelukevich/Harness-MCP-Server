export interface StringProperty {
  type: 'string';
  minLength?: number;
  enum?: string[];
}

export interface InputSchema {
  type: 'object';
  properties: Record<string, StringProperty>;
  required: string[];
  additionalProperties: false;
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: InputSchema;
}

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

export interface HarnessSession {
  phase: 'discovery' | 'confirmed' | 'proposed' | 'approved';
  stack?: string;
  plan?: string;
}
