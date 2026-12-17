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

export interface ToolAnnotations {
  readOnlyHint: boolean;
  destructiveHint: boolean;
  idempotentHint: boolean;
  openWorldHint: boolean;
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: InputSchema;
  annotations: ToolAnnotations;
}

export interface ToolRegistry {
  list(): ToolDefinition[];
  execute(toolName: string | undefined, toolArguments: unknown): unknown;
}
