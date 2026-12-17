import { randomUUID } from 'node:crypto';
import type { HarnessSession, SessionStore } from './types.js';

export function createSessionService(
  sessions: SessionStore = new Map<string, HarnessSession>(),
) {

  function startSession(detectedStack?: string) {
    const sessionId = randomUUID();
    sessions.set(sessionId, { phase: 'discovery' });
    return {
      session_id: sessionId,
      phase: 'discovery',
      detected_stack: detectedStack ?? null,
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

  function getSession(sessionId: string): Readonly<HarnessSession> {
    const session = sessions.get(sessionId);
    if (!session) throw Error('Unknown session; start again');
    return session;
  }

  function confirmStack(sessionId: string, stack: string) {
    getSession(sessionId);
    const updated = { phase: 'confirmed', stack } as const;
    sessions.set(sessionId, updated);
    return { ...updated };
  }

  function proposePlan(sessionId: string, plan: string) {
    const session = getSession(sessionId);
    if (!session.stack) throw Error('Confirm stack first');
    const phase = 'proposed';
    sessions.set(sessionId, { phase, stack: session.stack, plan });
    return { phase, plan };
  }

  function approvePlan(sessionId: string) {
    const session = getSession(sessionId);
    if (session.phase !== 'proposed') throw Error('Propose plan first');
    const phase = 'approved';
    sessions.set(sessionId, { ...session, phase });
    return { phase };
  }

  function describeSession(sessionId: string) {
    const { phase, stack, plan } = getSession(sessionId);
    return {
      session_id: sessionId,
      phase,
      stack: stack ?? null,
      plan: plan ?? null,
    };
  }

  function getApprovedSession(sessionId: string): Readonly<HarnessSession> {
    const session = getSession(sessionId);
    if (session.phase !== 'approved')
      throw Error('Confirm stack and approve plan first');
    return { ...session };
  }

  return {
    start: startSession,
    confirmStack,
    proposePlan,
    approvePlan,
    describeSession,
    getApprovedSession,
  };
}

export type SessionService = ReturnType<typeof createSessionService>;
