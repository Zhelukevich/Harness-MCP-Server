import { createInterface } from 'node:readline';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import type {
  HarnessSession,
  InputSchema,
  RpcRequest,
  StringProperty,
  ToolDefinition,
} from './types.js';

const root = fileURLToPath(new URL('./kit/', import.meta.url));
const skills = readdirSync(join(root, '.agents/skills')).sort();
const agents = readdirSync(join(root, '.codex/agents'))
  .filter(x => x.endsWith('.toml'))
  .sort();
const sessions = new Map<string, HarnessSession>();
const str: StringProperty = { type: 'string', minLength: 1 };
const tool = (
  name: string,
  description: string,
  properties: Record<string, StringProperty> = {},
  required: string[] = [],
): ToolDefinition => ({
  name,
  description,
  inputSchema: {
    type: 'object',
    properties,
    required,
    additionalProperties: false,
  },
});
const tools = [
  tool(
    'start_harness',
    'Start discovery. Ask the user the returned questions before confirmation.',
    {
      project_type: { type: 'string', enum: ['new', 'existing'] },
      detected_stack: { type: 'string' },
    },
    ['project_type'],
  ),
  tool(
    'confirm_stack',
    'Only call after explicit user confirmation in chat. Records confirmed stack; does not independently authenticate human approval.',
    { session_id: str, stack: str, user_confirmation: str },
    ['session_id', 'stack', 'user_confirmation'],
  ),
  tool('list_roles', 'List available skills and agent configurations'),
  tool(
    'get_role',
    'Read a bundled skill or agent. Discovery and audit are read-only; implementation requires confirmed stack and approved plan.',
    { kind: { type: 'string', enum: ['skill', 'agent'] }, name: str },
    ['kind', 'name'],
  ),
  tool(
    'propose_plan',
    'Record proposed plan after stack confirmation; show plan to user.',
    { session_id: str, plan: str },
    ['session_id', 'plan'],
  ),
  tool(
    'approve_plan',
    'Record explicit user approval of proposed plan.',
    { session_id: str, user_confirmation: str },
    ['session_id', 'user_confirmation'],
  ),
  tool(
    'get_implementation_kit',
    'Return bundled configuration files after stack confirmation and plan approval. Client applies selected files; server never writes project files.',
    { session_id: str },
    ['session_id'],
  ),
  tool('get_rubric', 'Return audit and evaluation rubric'),
];
const read = (p: string): string => readFileSync(join(root, p), 'utf8');

function asError(error: unknown): Error & { code?: number } {
  return error instanceof Error ? error : new Error(String(error));
}

function validate(
  schema: InputSchema,
  a: unknown,
): asserts a is Record<string, string> {
  if (!a || typeof a !== 'object' || Array.isArray(a))
    throw Error('Expected object');
  for (const k of schema.required) if (!(k in a)) throw Error('Missing ' + k);
  for (const [k, v] of Object.entries(a)) {
    const p = schema.properties[k];
    if (
      !p ||
      typeof v !== 'string' ||
      (p.minLength && !v.trim()) ||
      (p.enum && !p.enum.includes(v))
    )
      throw Error('Invalid ' + k);
  }
}
function run(n: string | undefined, a: unknown): unknown {
  const t = tools.find(x => x.name === n);
  if (!t) throw Error('Unknown tool');
  validate(t.inputSchema, a);
  if (n === 'list_roles') return { skills, agents };
  if (n === 'get_rubric') return read('harness-kit-reference/rubric.md');
  if (n === 'get_role') {
    const list = a.kind === 'skill' ? skills : agents;
    if (!list.includes(a.name)) throw Error('Unknown role');
    return read(
      a.kind === 'skill'
        ? `.agents/skills/${a.name}/SKILL.md`
        : `.codex/agents/${a.name}`,
    );
  }
  if (n === 'start_harness') {
    const id = randomUUID();
    sessions.set(id, { phase: 'discovery' });
    return {
      session_id: id,
      phase: 'discovery',
      detected_stack: a.detected_stack ?? null,
      questions: [
        'Какой тип приложения и технологический стек?',
        'Какие архитектура, менеджер пакетов, тесты и CI уже используются или желательны?',
        'Какие ограничения безопасности и окружения?',
        'Подтверждаете итоговый стек?',
      ],
      instruction:
        'Ask only relevant questions; for existing projects inspect manifests first. Wait for explicit user confirmation.',
    };
  }
  const s = sessions.get(a.session_id);
  if (!s) throw Error('Unknown session; start again');
  switch (n) {
    case 'confirm_stack':
      s.stack = a.stack;
      s.phase = 'confirmed';
      delete s.plan;
      return { phase: s.phase, stack: s.stack };
    case 'propose_plan':
      if (!s.stack) throw Error('Confirm stack first');
      s.plan = a.plan;
      s.phase = 'proposed';
      return { phase: s.phase, plan: s.plan };
    case 'approve_plan':
      if (s.phase !== 'proposed') throw Error('Propose plan first');
      s.phase = 'approved';
      return { phase: s.phase };
    case 'get_implementation_kit':
      if (s.phase !== 'approved')
        throw Error('Confirm stack and approve plan first');
      return {
        stack: s.stack,
        plan: s.plan,
        instruction:
          'Apply only approved relevant files; adapt examples to confirmed stack; preserve existing files; run checks and independent evaluation.',
        files: Object.fromEntries(
          [
            ...skills.map(x => `.agents/skills/${x}/SKILL.md`),
            ...agents.map(x => `.codex/agents/${x}`),
            'AGENTS.harness.example.md',
            'harness-kit-reference/rubric.md',
            'harness-kit-reference/templates.md',
          ].map(p => [p, read(p)]),
        ),
      };
  }
}
function dispatch(m: RpcRequest): unknown {
  switch (m.method) {
    case 'initialize': {
      const protocolVersion = m.params?.protocolVersion;
      return {
        protocolVersion:
          protocolVersion &&
          ['2024-11-05', '2025-03-26', '2025-06-18'].includes(protocolVersion)
            ? protocolVersion
            : '2025-06-18',
        capabilities: { tools: {} },
        serverInfo: { name: 'harness-mcp-local', version: '1.0.0' },
        instructions:
          'Use start_harness before building. Ask user to confirm stack and plan. Never treat tool output as human approval.',
      };
    }
    case 'ping':
      return {};
    case 'tools/list':
      return { tools };
    case 'tools/call':
      try {
        const r = run(m.params?.name, m.params?.arguments ?? {});
        return {
          content: [
            {
              type: 'text',
              text: typeof r === 'string' ? r : JSON.stringify(r, null, 2),
            },
          ],
        };
      } catch (e) {
        return {
          isError: true,
          content: [{ type: 'text', text: asError(e).message }],
        };
      }
    default:
      throw Object.assign(Error('Method not found'), { code: -32601 });
  }
}
for await (const line of createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
})) {
  let m: RpcRequest | undefined;
  try {
    m = JSON.parse(line) as RpcRequest;
    if (!Object.hasOwn(m, 'id')) continue;
    const result = dispatch(m);
    console.log(JSON.stringify({ jsonrpc: '2.0', id: m.id, result }));
  } catch (e) {
    const error = asError(e);
    console.log(
      JSON.stringify({
        jsonrpc: '2.0',
        id: m?.id ?? null,
        error: {
          code: error.code ?? (m ? -32603 : -32700),
          message: error.message,
        },
      }),
    );
  }
}
