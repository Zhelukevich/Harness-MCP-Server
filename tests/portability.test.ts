import assert from 'node:assert/strict';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createTestClient, parseToolOutput } from './helpers/stdio-client.js';

async function createPortableTestClient(serverKind: 'source' | 'bundle') {
  const workingDirectory = await mkdtemp(join(tmpdir(), 'harness-mcp-'));
  try {
    let serverEntry = fileURLToPath(new URL('../server.ts', import.meta.url));
    if (serverKind === 'bundle') {
      const bundleDirectory = join(workingDirectory, 'bundle');
      await cp(new URL('../dist/', import.meta.url), bundleDirectory, {
        recursive: true,
      });
      serverEntry = join(bundleDirectory, 'server.mjs');
    }
    const client = createTestClient(serverEntry, workingDirectory);
    return {
      ...client,
      async close() {
        try {
          await client.close();
        } finally {
          await rm(workingDirectory, { recursive: true, force: true });
        }
      },
    };
  } catch (error) {
    await rm(workingDirectory, { recursive: true, force: true });
    throw error;
  }
}

for (const serverKind of ['source', 'bundle'] as const) {
  test(
    `${serverKind} runs outside the project directory`,
    { timeout: 10_000 },
    async context => {
      const client = await createPortableTestClient(serverKind);
      context.after(() => client.close());

      const roles = parseToolOutput<{ skills: string[]; agents: string[] }>(
        await client.callTool('list_roles'),
      );
      assert.ok(roles.skills.length > 0);
      assert.ok(roles.agents.length > 0);
      const role = await client.callTool('get_role', {
        kind: 'skill',
        name: roles.skills[0],
      });
      assert.ok(!role.isError);
      assert.ok(role.content[0].text.length > 0);

      const { session_id: sessionId } = parseToolOutput<{ session_id: string }>(
        await client.callTool('start_harness', { project_type: 'new' }),
      );
      const sessionArguments = { session_id: sessionId };
      await client.callTool('confirm_stack', {
        ...sessionArguments,
        stack: 'TypeScript',
        user_confirmation: 'yes',
      });
      await client.callTool('propose_plan', {
        ...sessionArguments,
        plan: 'minimal',
      });
      await client.callTool('approve_plan', {
        ...sessionArguments,
        user_confirmation: 'yes',
      });
      const kit = parseToolOutput<{ files: Record<string, string> }>(
        await client.callTool('get_implementation_kit', sessionArguments),
      );
      assert.equal(
        kit.files['harness-kit-reference/rubric.md'],
        (await client.callTool('get_rubric')).content[0].text,
      );
      assert.ok(kit.files[`.agents/skills/${roles.skills[0]}/SKILL.md`]);
      assert.ok(kit.files[`.codex/agents/${roles.agents[0]}`]);
    },
  );
}
