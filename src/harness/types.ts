export type HarnessSession =
  | { phase: 'discovery'; stack?: never; plan?: never }
  | { phase: 'confirmed'; stack: string; plan?: never }
  | { phase: 'proposed' | 'approved'; stack: string; plan: string };

export interface SessionStore {
  get(sessionId: string): Readonly<HarnessSession> | undefined;
  set(sessionId: string, session: Readonly<HarnessSession>): void;
}
