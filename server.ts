import { startServer } from './src/main.js';

await startServer({
  kitDirectory: new URL('./kit/', import.meta.url),
  sessionDirectory: process.env.HARNESS_SESSION_DIR,
  input: process.stdin,
  output: process.stdout,
});
