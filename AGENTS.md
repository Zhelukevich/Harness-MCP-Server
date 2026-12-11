# Repository Guidelines

## Project Structure & Module Organization

`server.ts` is the entry point; `src/main.ts` wires dependencies together. Modules under `src/` separate responsibilities: `transport/` handles stdio, `protocol/` dispatches MCP requests, `tools/` defines the registry and validation, `harness/` manages session state, and `kit/` reads bundled content. Keep session logic independent of the filesystem and protocol. Add tool descriptions, schemas, and handlers together in `src/tools/registry.ts`.

`tests/` contains unit and integration tests; `tests/helpers/stdio-client.ts` provides the subprocess client. The root `kit/` holds distributable skills, agent definitions, and reference documents. `scripts/build.ts` generates `dist/server.mjs`, its source map, and `dist/kit/`. Do not edit generated output.

## Build, Test, and Development Commands

Use a Node.js version matching `package.json`: `^20.19.0 || ^22.13.0 || >=24`.

- `npm ci`: install locked development dependencies.
- `npm start`: run the TypeScript server through tsx.
- `npm run typecheck`: check strict TypeScript types without emitting files.
- `npm run build`: typecheck, bundle with esbuild, and copy Kit assets.
- `npm run start:dist`: run the built server.
- `npm run lint` / `npm run lint:fix`: check ESLint rules or apply supported fixes.
- `npm test`: build and run all `tests/*.test.ts` files.
- `npm run check`: run lint, typechecking, build, and tests before submitting changes.

## Coding Style & Naming Conventions

Follow existing TypeScript style: two-space indentation, single quotes, semicolons, and trailing commas in multiline structures. Use ESM imports with `.js` extensions for local modules and `import type` for type-only dependencies. Prefer camelCase functions and variables, PascalCase types, and descriptive lowercase filenames. ESLint enforces recommended JavaScript/TypeScript rules, strict equality, and `const` where possible; no separate formatter is configured.

## Testing Guidelines

Use `node:test` and `node:assert/strict`. Name files `tests/<area>.test.ts` and describe observable behavior in test names. Cover validation failures, session transitions, protocol responses, and portability when affected. Preserve integration checks against both source and bundled servers. No numeric coverage threshold is configured.

## Commit & Pull Request Guidelines

History includes `feat:` and `refactor:` prefixes alongside plain imperative summaries. Use a concise, action-oriented subject. Keep pull requests focused; explain the problem, resulting behavior, related issues, and validation commands run. Include protocol examples when changing tool contracts.

## Runtime Constraints

Reserve stdout for JSON-RPC messages. Keep Kit paths relative to the entry point so copied builds work from other working directories. Distribute the entire `dist/` directory, including `kit/`.
