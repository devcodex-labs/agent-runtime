import assert from 'node:assert/strict';
import test from 'node:test';
import { createRuntime, defineTool, InMemoryRuntimeStateStore } from '../dist/index.js';

test('runs a task and emits ordered lifecycle events', async () => {
  const events = [];
  const runtime = createRuntime({
    idGenerator: (() => {
      let index = 0;
      return () => `id-${++index}`;
    })(),
    now: () => new Date('2026-09-15T00:00:00.000Z'),
    eventSink: (event) => {
      events.push(event);
    },
  });

  const result = await runtime.run({ type: 'echo', input: 'hello' }, async (context, task) => {
    await context.state.set('last-input', task.input);
    return context.state.get('last-input');
  });

  assert.equal(result.output, 'hello');
  assert.equal(result.task.status, 'completed');
  assert.deepEqual(events.map((event) => event.type), [
    'task.created',
    'task.started',
    'task.completed',
  ]);
});

test('registers and calls tools through runtime context', async () => {
  const runtime = createRuntime({
    tools: [
      defineTool({
        name: 'uppercase',
        execute: (input) => String(input).toUpperCase(),
      }),
    ],
  });

  const result = await runtime.run({ type: 'tool-call', input: 'codex' }, (context, task) =>
    context.callTool('uppercase', task.input),
  );

  assert.equal(result.output, 'CODEX');
  assert.deepEqual(runtime.tools.list(), [{ name: 'uppercase' }]);
});

test('persists state in the configured in-memory state store', async () => {
  const state = new InMemoryRuntimeStateStore();
  const runtime = createRuntime({ state });

  await runtime.run({ type: 'state-write' }, (context) => context.state.set('answer', 42));

  assert.equal(await state.get('answer'), 42);
});

test('emits tool failure before failing the task', async () => {
  const events = [];
  const runtime = createRuntime({
    tools: [
      defineTool({
        name: 'fail',
        execute: () => {
          throw new Error('boom');
        },
      }),
    ],
    eventSink: (event) => events.push(event),
  });

  await assert.rejects(
    runtime.run({ type: 'tool-failure' }, (context) => context.callTool('fail', {})),
    {
      message: 'boom',
      code: 'TASK_FAILED',
    },
  );

  assert.deepEqual(events.map((event) => event.type), [
    'task.created',
    'task.started',
    'tool.started',
    'tool.failed',
    'task.failed',
  ]);
});
