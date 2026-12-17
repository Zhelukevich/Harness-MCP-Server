import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ToolDefinition } from '../src/tools/types.js';
import { createTestClient, parseToolOutput } from './helpers/stdio-client.js';

const serverEntries = [
  fileURLToPath(new URL('../server.ts', import.meta.url)),
  fileURLToPath(new URL('../dist/server.mjs', import.meta.url)),
];

for (const serverEntry of serverEntries) {
  test(
    `stdio workflow and gates (${serverEntry})`,
    { timeout: 10_000 },
    async context => {
      const client = createTestClient(serverEntry);
      context.after(() => client.close());
      const initialization = await client.request<{
        protocolVersion: string;
      }>('initialize', {
        protocolVersion: '2025-06-18',
      });
      assert.equal(initialization.protocolVersion, '2025-06-18');

      const listedTools = await client.request<{ tools: ToolDefinition[] }>(
        'tools/list',
      );
      assert.equal(listedTools.tools.length, 9);
      const readOnlyTools = [
        'get_session',
        'list_roles',
        'get_role',
        'get_implementation_kit',
        'get_rubric',
      ];
      const destructiveTools = ['confirm_stack', 'propose_plan'];
      for (const { name, annotations } of listedTools.tools) {
        assert.deepEqual(
          annotations,
          {
            readOnlyHint: readOnlyTools.includes(name),
            destructiveHint: destructiveTools.includes(name),
            idempotentHint: name !== 'start_harness',
            openWorldHint: false,
          },
          name,
        );
      }

      const { session_id: sessionId } = parseToolOutput<{
        session_id: string;
      }>(await client.callTool('start_harness', { project_type: 'new' }));
      const sessionArguments = { session_id: sessionId };
      assert.deepEqual(
        parseToolOutput(await client.callTool('get_session', sessionArguments)),
        { ...sessionArguments, phase: 'discovery', stack: null, plan: null },
      );
      assert.ok((await client.callTool('get_session')).isError);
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
    },
  );

  test(
    `stdio restores sessions after restart (${serverEntry})`,
    { timeout: 10_000 },
    async () => {
      const directory = await mkdtemp(join(tmpdir(), 'harness-sessions-'));
      const sessionDirectory = join(directory, 'sessions');
      let client = createTestClient(serverEntry, directory, sessionDirectory);
      try {
        const approval = { user_confirmation: 'yes' };
        const approved = parseToolOutput<{ session_id: string }>(
          await client.callTool('start_harness', { project_type: 'existing' }),
        );
        const proposed = parseToolOutput<{ session_id: string }>(
          await client.callTool('start_harness', { project_type: 'new' }),
        );
        const approvedArgs = { session_id: approved.session_id };
        const proposedArgs = { session_id: proposed.session_id };

        for (const args of [approvedArgs, proposedArgs]) {
          parseToolOutput(await client.callTool('confirm_stack', {
            ...args, ...approval, stack: 'TypeScript',
          }));
          parseToolOutput(await client.callTool('propose_plan', {
            ...args, plan: 'Проверить сборку',
          }));
        }
        parseToolOutput(await client.callTool('approve_plan', {
          ...approvedArgs, ...approval,
        }));
        await client.close();
        client = createTestClient(serverEntry, undefined, sessionDirectory);

        assert.deepEqual(
          parseToolOutput(await client.callTool('get_session', approvedArgs)),
          {
            ...approvedArgs,
            phase: 'approved',
            stack: 'TypeScript',
            plan: 'Проверить сборку',
          },
        );
        const kit = parseToolOutput<{ plan: string }>(
          await client.callTool('get_implementation_kit', approvedArgs),
        );
        assert.equal(kit.plan, 'Проверить сборку');
        assert.deepEqual(
          parseToolOutput(await client.callTool('get_session', proposedArgs)),
          {
            ...proposedArgs,
            phase: 'proposed',
            stack: 'TypeScript',
            plan: 'Проверить сборку',
          },
        );
        assert.ok((await client.callTool('get_implementation_kit', proposedArgs)).isError);
        parseToolOutput(await client.callTool('propose_plan', {
          ...approvedArgs,
          plan: 'Новый план',
        }));
        assert.ok((await client.callTool('get_implementation_kit', approvedArgs)).isError);

        await writeFile(join(sessionDirectory, proposed.session_id + '.json'), '{"phase":"approved"}');
        const invalid = await client.callTool('get_session', proposedArgs);
        assert.equal(invalid.isError, true);
        assert.equal(invalid.content[0].text, 'Saved session is invalid');
        const unknown = await client.callTool('get_session', { session_id: '../unknown' });
        assert.equal(unknown.isError, true);
        assert.equal(unknown.content[0].text, 'Unknown session; start again');
      } finally {
        await client.close();
        await rm(directory, { recursive: true, force: true });
      }
    },
  );
}
