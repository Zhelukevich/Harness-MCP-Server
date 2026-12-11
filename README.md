# Harness MCP Local

Локальный stdio MCP на TypeScript (ESM), Node.js 20.19+, 22.13+ или 24+. Собранный сервер запускается без зависимостей времени выполнения. Включает исходный Kit v1.1.

## Разработка и сборка

Установите инструменты разработки командой `npm ci`.

| Команда | Назначение |
| --- | --- |
| `npm start` | Запуск `server.ts` через tsx |
| `npm run typecheck` | Строгая проверка типов TypeScript без генерации файлов |
| `npm run build` | Проверка типов и сборка esbuild в `dist/server.mjs` с картой исходников и копированием `kit/` в `dist/kit/` |
| `npm run start:dist` | Запуск собранного сервера |
| `npm run lint` | Проверка TypeScript и конфигурации ESLint |
| `npm run lint:fix` | Автоматическое исправление поддерживаемых ошибок ESLint |
| `npm test` | Сборка и протокольные тесты исходного и собранного сервера |
| `npm run check` | Линтер, проверка типов, сборка и тесты |

Для переноса сборки скопируйте весь каталог `dist/`, включая `kit/`. Для подключения сборки в MCP-клиенте укажите путь к `dist/server.mjs`.

Настройки инструментов: [TypeScript](https://www.typescriptlang.org/tsconfig/strict.html) — `tsconfig.json` с `strict: true`, [esbuild](https://esbuild.github.io/api/) — `scripts/build.ts`, [ESLint](https://typescript-eslint.io/getting-started/) — `eslint.config.mjs` с правилами typescript-eslint. Каталоги `dist/` и `kit/` исключены из проверки линтером.

## Windows / Codex
Распакуйте в C:/tools/harness-mcp, выполните `npm ci` и `npm run build`. В пользовательском ~/.codex/config.toml добавьте:

```toml
[mcp_servers.harness]
command = "node"
args = ["C:/tools/harness-mcp/dist/server.mjs"]
```
Перезапустите Codex. Проверьте `codex mcp list` (если CLI установлен). Для VS Code с MCP-клиентом, использующим `.vscode/mcp.json`, см. пример ниже; Codex использует собственную конфигурацию.

```json
{"servers":{"harness":{"type":"stdio","command":"node","args":["C:/tools/harness-mcp/dist/server.mjs"]}}}
```

Промпт: «Используй MCP harness. Начни discovery, спроси меня о стеке, дождись подтверждения, предложи план и дождись одобрения. Затем используй подходящие роли и проверь результат».

## Границы
Сервер предоставляет 8 инструментов, не запускает команды и не пишет в проекты. Codex читает проект, задаёт вопросы и применяет согласованные файлы. Подтверждение передаётся клиентом: сервер не может удостоверить, что пользователь действительно дал согласие. Состояние сессий хранится в памяти и сбрасывается при перезапуске. Роли возвращаются как текст, не запускаются сервером автоматически. Для нативного обнаружения Skills и агентов клиент должен установить соответствующие файлы. Не требуется API-ключ для сервера; сам Codex может требовать авторизацию. Реализован минимальный JSON-RPC MCP stdio, не официальный SDK; не проверен в реальном Codex.

## Проверка
`npm run check` — линтер, строгая проверка типов и локальные протокольные smoke tests исходного TypeScript-сервера и сборки.
