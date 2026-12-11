import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export function createKitCatalog(directory: URL) {
  const kitDirectory = fileURLToPath(directory);
  const skillNames = readdirSync(join(kitDirectory, '.agents/skills')).sort();
  const agentFileNames = readdirSync(join(kitDirectory, '.codex/agents'))
    .filter(fileName => fileName.endsWith('.toml'))
    .sort();

  function readFile(relativePath: string): string {
    return readFileSync(join(kitDirectory, relativePath), 'utf8');
  }

  function listRoles() {
    return { skills: [...skillNames], agents: [...agentFileNames] };
  }

  function readRole(kind: string, roleName: string): string {
    const availableRoles = kind === 'skill' ? skillNames : agentFileNames;
    if (!availableRoles.includes(roleName)) throw Error('Unknown role');

    return readFile(
      kind === 'skill'
        ? `.agents/skills/${roleName}/SKILL.md`
        : `.codex/agents/${roleName}`,
    );
  }

  function readRubric(): string {
    return readFile('harness-kit-reference/rubric.md');
  }

  function readImplementationFiles(): Record<string, string> {
    const filePaths = [
      ...skillNames.map(skillName => `.agents/skills/${skillName}/SKILL.md`),
      ...agentFileNames.map(fileName => `.codex/agents/${fileName}`),
      'AGENTS.harness.example.md',
      'harness-kit-reference/rubric.md',
      'harness-kit-reference/templates.md',
    ];
    return Object.fromEntries(
      filePaths.map(relativePath => [relativePath, readFile(relativePath)]),
    );
  }

  return { listRoles, readRole, readRubric, readImplementationFiles };
}

export type KitCatalog = ReturnType<typeof createKitCatalog>;
