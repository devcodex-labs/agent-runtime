# agent-runtime

Composable runtime primitives for agent task execution, tools, events, state, and recovery.

## Install

```sh
npm install @devcodex-labs/agent-runtime
```

## Quick Start

```ts
import { createRuntime, defineTool } from '@devcodex-labs/agent-runtime';

const runtime = createRuntime({
  tools: [
    defineTool({
      name: 'uppercase',
      execute: (input) => String(input).toUpperCase(),
    }),
  ],
  eventSink: (event) => {
    console.log(event.type, event.taskId);
  },
});

const result = await runtime.run({ type: 'example', input: 'codex' }, (context, task) =>
  context.callTool('uppercase', task.input),
);

console.log(result.output);
```

## Runtime Surface

- `createRuntime(options)` creates an agent runtime instance.
- `runtime.run(task, executor)` runs one task and emits lifecycle events.
- `defineTool(spec)` defines a named tool contract.
- `RuntimeContext` exposes task metadata, state, tools, cancellation, and event emission.
- `InMemoryRuntimeStateStore` provides the first built-in state store.

## Local development

Node.js `^20.19.0 || >=22.12.0` is required.

```sh
npm ci
npm run typecheck
npm test
```

`npm test` builds the project through `pretest` before running the tests with the built-in Node.js test runner.

## Release

Releases are tag-driven. A `vX.Y.Z` tag must match `package.json` version `X.Y.Z`; the publish workflow validates that before `npm publish --access public`.

## License

Apache-2.0
