import { randomUUID } from 'node:crypto';
import type { HarnessSession } from './types.js';

export function createSessionService() {
  const sessions = new Map<string, HarnessSession>();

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

  function getSession(sessionId: string): HarnessSession {
    const session = sessions.get(sessionId);
    if (!session) throw Error('Unknown session; start again');
    return session;
  }

  function confirmStack(sessionId: string, stack: string) {
    const session = getSession(sessionId);
    session.stack = stack;
    session.phase = 'confirmed';
    delete session.plan;
    return { phase: session.phase, stack: session.stack };
  }

  function proposePlan(sessionId: string, plan: string) {
    const session = getSession(sessionId);
    if (!session.stack) throw Error('Confirm stack first');
    session.plan = plan;
    session.phase = 'proposed';
    return { phase: session.phase, plan: session.plan };
  }

  function approvePlan(sessionId: string) {
    const session = getSession(sessionId);
    if (session.phase !== 'proposed') throw Error('Propose plan first');
    session.phase = 'approved';
    return { phase: session.phase };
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
    getApprovedSession,
  };
}

export type SessionService = ReturnType<typeof createSessionService>;
