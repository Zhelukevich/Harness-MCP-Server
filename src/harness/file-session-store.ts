import { randomUUID } from 'node:crypto';
import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { isAbsolute, join, parse } from 'node:path';
import type { HarnessSession, SessionStore } from './types.js';

const sessionIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function isSessionId(sessionId: string): boolean {
  return sessionId.length === 36 && sessionIdPattern.test(sessionId);
}

function isFsError(error: unknown, code: string): boolean {
  return error instanceof Error && (error as NodeJS.ErrnoException).code === code;
}

function parseSession(text: string): HarnessSession {
  const data: unknown = JSON.parse(text);
  if (typeof data === 'object' && data !== null) {
    const { phase, stack, plan } = data as Record<string, unknown>;
    if (phase === 'discovery' && stack === undefined && plan === undefined) {
      return { phase };
    }
    if (typeof stack === 'string' && stack.trim()) {
      if (phase === 'confirmed' && plan === undefined) {
        return { phase, stack };
      }
      if (
        (phase === 'proposed' || phase === 'approved') &&
        typeof plan === 'string' &&
        plan.trim()
      ) {
        return { phase, stack, plan };
      }
    }
  }
  throw Error('Invalid session state');
}

export function createFileSessionStore(directory: string): SessionStore {
  const { root } = parse(directory);
  if (
    !isAbsolute(directory) ||
    (process.platform === 'win32' && root.length === 1)
  ) {
    throw Error('HARNESS_SESSION_DIR must be an absolute path');
  }

  return {
    get(sessionId) {
      if (!isSessionId(sessionId)) return undefined;

      let contents: string;
      try {
        contents = readFileSync(join(directory, sessionId + '.json'), 'utf8');
      } catch (error) {
        if (isFsError(error, 'ENOENT')) return undefined;
        throw Error('Could not read saved session', { cause: error });
      }

      try {
        return parseSession(contents);
      } catch (error) {
        throw Error('Saved session is invalid', { cause: error });
      }
    },
    set(sessionId, session) {
      if (!isSessionId(sessionId)) throw Error('Invalid session ID');

      const path = join(directory, sessionId + '.json');
      const temporaryPath = join(directory, randomUUID() + '.tmp');
      let temporaryFileCreated = false;
      try {
        mkdirSync(directory, { recursive: true, mode: 0o700 });
        const temporaryFile = openSync(temporaryPath, 'wx', 0o600);
        temporaryFileCreated = true;
        try {
          writeFileSync(temporaryFile, JSON.stringify(session), 'utf8');
        } finally {
          closeSync(temporaryFile);
        }
        renameSync(temporaryPath, path);
      } catch (error) {
        if (temporaryFileCreated) {
          try {
            rmSync(temporaryPath, { force: true });
          } catch {
            // Preserve the original storage error if cleanup also fails.
          }
        }
        throw Error('Could not save session', { cause: error });
      }
    },
  };
}
