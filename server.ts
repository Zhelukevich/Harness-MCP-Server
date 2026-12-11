import { startServer } from './src/main.js';

await startServer({
  kitDirectory: new URL('./kit/', import.meta.url),
  input: process.stdin,
  output: process.stdout,
});
