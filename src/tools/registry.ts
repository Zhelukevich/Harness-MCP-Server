import type { SessionService } from '../harness/sessions.js';
import type { KitCatalog } from '../kit/catalog.js';
import type { StringProperty, ToolDefinition, ToolRegistry } from './types.js';
import { validateToolArguments } from './validation.js';

type ToolHandler = (toolArguments: Record<string, string>) => unknown;

interface RegisteredTool extends ToolDefinition {
  handler: ToolHandler;
}

function defineTool(
  name: string,
  handler: ToolHandler,
  description: string,
  properties: Record<string, StringProperty> = {},
  required: string[] = [],
): RegisteredTool {
  return {
    name,
    description,
    inputSchema: {
      type: 'object',
      properties,
      required,
      additionalProperties: false,
    },
    handler,
  };
}

interface RegistryDependencies {
  sessions: SessionService;
  catalog: KitCatalog;
}

export function createToolRegistry({
  sessions,
  catalog,
}: RegistryDependencies): ToolRegistry {
  const nonEmptyStringSchema: StringProperty = { type: 'string', minLength: 1 };
  const toolDefinitions = [
    defineTool(
      'start_harness',
      toolArguments => sessions.start(toolArguments.detected_stack),
      'Start discovery. Ask the user the returned questions before confirmation.',
      {
        project_type: { type: 'string', enum: ['new', 'existing'] },
        detected_stack: { type: 'string' },
      },
      ['project_type'],
    ),
    defineTool(
      'confirm_stack',
      toolArguments =>
        sessions.confirmStack(toolArguments.session_id, toolArguments.stack),
      'Only call after explicit user confirmation in chat. Records confirmed stack; does not independently authenticate human approval.',
      {
        session_id: nonEmptyStringSchema,
        stack: nonEmptyStringSchema,
        user_confirmation: nonEmptyStringSchema,
      },
      ['session_id', 'stack', 'user_confirmation'],
    ),
    defineTool(
      'list_roles',
      () => catalog.listRoles(),
      'List available skills and agent configurations',
    ),
    defineTool(
      'get_role',
      toolArguments => catalog.readRole(toolArguments.kind, toolArguments.name),
      'Read a bundled skill or agent. Discovery and audit are read-only; implementation requires confirmed stack and approved plan.',
      {
        kind: { type: 'string', enum: ['skill', 'agent'] },
        name: nonEmptyStringSchema,
      },
      ['kind', 'name'],
    ),
    defineTool(
      'propose_plan',
      toolArguments =>
        sessions.proposePlan(toolArguments.session_id, toolArguments.plan),
      'Record proposed plan after stack confirmation; show plan to user.',
      { session_id: nonEmptyStringSchema, plan: nonEmptyStringSchema },
      ['session_id', 'plan'],
    ),
    defineTool(
      'approve_plan',
      toolArguments => sessions.approvePlan(toolArguments.session_id),
      'Record explicit user approval of proposed plan.',
      {
        session_id: nonEmptyStringSchema,
        user_confirmation: nonEmptyStringSchema,
      },
      ['session_id', 'user_confirmation'],
    ),
    defineTool(
      'get_implementation_kit',
      toolArguments => {
        const session = sessions.getApprovedSession(toolArguments.session_id);
        return {
          stack: session.stack,
          plan: session.plan,
          instruction:
            'Apply only approved relevant files; adapt examples to confirmed stack; preserve existing files; run checks and independent evaluation.',
          files: catalog.readImplementationFiles(),
        };
      },
      'Return bundled configuration files after stack confirmation and plan approval. Client applies selected files; server never writes project files.',
      { session_id: nonEmptyStringSchema },
      ['session_id'],
    ),
    defineTool(
      'get_rubric',
      () => catalog.readRubric(),
      'Return audit and evaluation rubric',
    ),
  ];

  function list(): ToolDefinition[] {
    return toolDefinitions.map(({ name, description, inputSchema }) => ({
      name,
      description,
      inputSchema,
    }));
  }

  function execute(
    toolName: string | undefined,
    toolArguments: unknown,
  ): unknown {
    const registeredTool = toolDefinitions.find(
      definition => definition.name === toolName,
    );
    if (!registeredTool) throw Error('Unknown tool');
    validateToolArguments(registeredTool.inputSchema, toolArguments);
    return registeredTool.handler(toolArguments);
  }

  return { list, execute };
}
