import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSessionService } from '../src/harness/sessions.js';

test('session workflow requires stack confirmation and plan approval', () => {
  const sessions = createSessionService();
  const discovery = sessions.start('TypeScript');
  const sessionId = discovery.session_id;

  assert.equal(discovery.phase, 'discovery');
  assert.equal(discovery.detected_stack, 'TypeScript');
  assert.equal(discovery.questions.length, 4);
  assert.throws(
    () => sessions.proposePlan(sessionId, 'minimal'),
    /Confirm stack first/,
  );
  assert.throws(() => sessions.approvePlan(sessionId), /Propose plan first/);
  assert.throws(
    () => sessions.getApprovedSession(sessionId),
    /Confirm stack and approve plan first/,
  );

  assert.deepEqual(sessions.confirmStack(sessionId, 'Go'), {
    phase: 'confirmed',
    stack: 'Go',
  });
  assert.throws(() => sessions.approvePlan(sessionId), /Propose plan first/);
  assert.deepEqual(sessions.proposePlan(sessionId, 'minimal'), {
    phase: 'proposed',
    plan: 'minimal',
  });
  assert.throws(
    () => sessions.getApprovedSession(sessionId),
    /Confirm stack and approve plan first/,
  );
  assert.deepEqual(sessions.approvePlan(sessionId), { phase: 'approved' });
  assert.deepEqual(sessions.getApprovedSession(sessionId), {
    phase: 'approved',
    stack: 'Go',
    plan: 'minimal',
  });
  assert.throws(() => sessions.approvePlan(sessionId), /Propose plan first/);
});

test('confirming the stack again clears the previous plan and approval', () => {
  const sessions = createSessionService();
  const { session_id: sessionId } = sessions.start();
  sessions.confirmStack(sessionId, 'Go');
  sessions.proposePlan(sessionId, 'old plan');
  sessions.approvePlan(sessionId);

  sessions.confirmStack(sessionId, 'TypeScript');
  assert.throws(
    () => sessions.getApprovedSession(sessionId),
    /Confirm stack and approve plan first/,
  );
  assert.throws(() => sessions.approvePlan(sessionId), /Propose plan first/);
  sessions.proposePlan(sessionId, 'new plan');
  sessions.approvePlan(sessionId);
  assert.deepEqual(sessions.getApprovedSession(sessionId), {
    phase: 'approved',
    stack: 'TypeScript',
    plan: 'new plan',
  });
});

test('replacing an approved plan requires approval again', () => {
  const sessions = createSessionService();
  const { session_id: sessionId } = sessions.start();
  sessions.confirmStack(sessionId, 'Go');
  sessions.proposePlan(sessionId, 'old plan');
  sessions.approvePlan(sessionId);
  sessions.proposePlan(sessionId, 'replacement');
  assert.throws(
    () => sessions.getApprovedSession(sessionId),
    /Confirm stack and approve plan first/,
  );
  sessions.approvePlan(sessionId);
  assert.equal(sessions.getApprovedSession(sessionId).plan, 'replacement');
});

test('service instances and sessions have independent state', () => {
  const firstService = createSessionService();
  const secondService = createSessionService();
  const { session_id: firstId, detected_stack: detectedStack } =
    firstService.start();
  const { session_id: secondId } = firstService.start();
  assert.equal(detectedStack, null);
  assert.notEqual(firstId, secondId);
  firstService.confirmStack(firstId, 'Go');
  assert.throws(
    () => firstService.proposePlan(secondId, 'plan'),
    /Confirm stack first/,
  );
  assert.throws(
    () => secondService.confirmStack(firstId, 'Go'),
    /Unknown session; start again/,
  );
  assert.throws(
    () => firstService.approvePlan('missing'),
    /Unknown session; start again/,
  );
});

test('returned session snapshots cannot change the stored state', () => {
  const sessions = createSessionService();
  const { session_id: sessionId } = sessions.start();
  sessions.confirmStack(sessionId, 'Go');
  sessions.proposePlan(sessionId, 'minimal');
  sessions.approvePlan(sessionId);
  const snapshot = sessions.getApprovedSession(sessionId);
  Object.assign(snapshot, {
    phase: 'discovery',
    stack: 'changed',
    plan: 'changed',
  });
  assert.deepEqual(sessions.getApprovedSession(sessionId), {
    phase: 'approved',
    stack: 'Go',
    plan: 'minimal',
  });
});
