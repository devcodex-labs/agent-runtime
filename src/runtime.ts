import { randomUUID } from 'node:crypto';
import type { RuntimeContext, RuntimeStateStore } from './context.js';
import { InMemoryRuntimeStateStore } from './context.js';
import type { RuntimeEvent, RuntimeEventSink, RuntimeEventType } from './events.js';
import type { RuntimeTask, RuntimeTaskSnapshot, RuntimeTaskStatus } from './task.js';
import { normalizeRuntimeError } from './task.js';
import type { RuntimeTool } from './tools.js';
import { normalizeToolError, RuntimeToolRegistry } from './tools.js';

export type RuntimeExecutor<TInput = unknown, TOutput = unknown> = (
  context: RuntimeContext,
  task: RuntimeTask<TInput>,
) => TOutput | Promise<TOutput>;

export interface AgentRuntimeOptions {
  tools?: RuntimeTool[];
  state?: RuntimeStateStore;
  eventSink?: RuntimeEventSink;
  idGenerator?: () => string;
  now?: () => Date;
}

export class AgentRuntime {
  readonly #tools: RuntimeToolRegistry;
  readonly #state: RuntimeStateStore;
  readonly #eventSink: RuntimeEventSink | undefined;
  readonly #idGenerator: () => string;
  readonly #now: () => Date;

  constructor(options: AgentRuntimeOptions = {}) {
    this.#tools = new RuntimeToolRegistry(options.tools ?? []);
    this.#state = options.state ?? new InMemoryRuntimeStateStore();
    this.#eventSink = options.eventSink;
    this.#idGenerator = options.idGenerator ?? randomUUID;
    this.#now = options.now ?? (() => new Date());
  }

  get tools(): RuntimeToolRegistry {
    return this.#tools;
  }

  async run<TInput = unknown, TOutput = unknown>(
    task: RuntimeTask<TInput>,
    executor: RuntimeExecutor<TInput, TOutput>,
    options: { signal?: AbortSignal } = {},
  ): Promise<{ task: RuntimeTaskSnapshot<TInput>; output: TOutput }> {
    const now = this.#timestamp();
    const snapshot: RuntimeTaskSnapshot<TInput> = {
      id: task.id ?? this.#idGenerator(),
      type: task.type,
      ...(task.input === undefined ? {} : { input: task.input }),
      metadata: task.metadata ?? {},
      status: 'created',
      createdAt: now,
      updatedAt: now,
    };

    await this.#emitTaskEvent(snapshot, 'task.created');
    await this.#transition(snapshot, 'running', 'task.started');

    const context = this.#createContext(snapshot, options.signal);

    try {
      this.#throwIfAborted(options.signal);
      const output = await executor(context, task);
      this.#throwIfAborted(options.signal);
      await this.#transition(snapshot, 'completed', 'task.completed');
      return { task: snapshot, output };
    } catch (error) {
      if (this.#isAbortError(error)) {
        await this.#transition(snapshot, 'cancelled', 'task.cancelled');
        throw normalizeRuntimeError(error, 'TASK_CANCELLED');
      }

      await this.#transition(snapshot, 'failed', 'task.failed', {
        error: normalizeRuntimeError(error, 'TASK_FAILED'),
      });
      throw normalizeRuntimeError(error, 'TASK_FAILED');
    }
  }

  #createContext(task: RuntimeTaskSnapshot, signal?: AbortSignal): RuntimeContext {
    return {
      task,
      ...(signal ? { signal } : {}),
      state: this.#state,
      tools: this.#tools,
      emit: async (event) => {
        await this.#emit(event);
      },
      callTool: async <TInput = unknown, TOutput = unknown>(
        name: string,
        input: TInput,
      ): Promise<TOutput> => {
        const tool = this.#tools.get(name);
        await this.#emit({
          id: this.#idGenerator(),
          taskId: task.id,
          type: 'tool.started',
          at: this.#timestamp(),
          toolName: name,
          data: input,
        });

        try {
          const output = await tool.execute(input, this.#createContext(task, signal));
          await this.#emit({
            id: this.#idGenerator(),
            taskId: task.id,
            type: 'tool.completed',
            at: this.#timestamp(),
            toolName: name,
            data: output,
          });
          return output as TOutput;
        } catch (error) {
          await this.#emit({
            id: this.#idGenerator(),
            taskId: task.id,
            type: 'tool.failed',
            at: this.#timestamp(),
            toolName: name,
            error: normalizeToolError(error),
          });
          throw error;
        }
      },
    };
  }

  async #transition(
    task: RuntimeTaskSnapshot,
    nextStatus: RuntimeTaskStatus,
    type: RuntimeEventType,
    extra: Partial<RuntimeEvent> = {},
  ): Promise<void> {
    const previousStatus = task.status;
    task.status = nextStatus;
    task.updatedAt = this.#timestamp();
    await this.#emitTaskEvent(task, type, previousStatus, extra);
  }

  async #emitTaskEvent(
    task: RuntimeTaskSnapshot,
    type: RuntimeEventType,
    previousStatus?: RuntimeTaskStatus,
    extra: Partial<RuntimeEvent> = {},
  ): Promise<void> {
    await this.#emit({
      id: this.#idGenerator(),
      taskId: task.id,
      type,
      at: this.#timestamp(),
      ...(previousStatus ? { previousStatus } : {}),
      nextStatus: task.status,
      ...extra,
    });
  }

  async #emit(event: RuntimeEvent): Promise<void> {
    await this.#eventSink?.(event);
  }

  #timestamp(): string {
    return this.#now().toISOString();
  }

  #throwIfAborted(signal?: AbortSignal): void {
    if (signal?.aborted) {
      throw new DOMException('The runtime task was cancelled', 'AbortError');
    }
  }

  #isAbortError(error: unknown): boolean {
    return error instanceof DOMException && error.name === 'AbortError';
  }
}

export function createRuntime(options: AgentRuntimeOptions = {}): AgentRuntime {
  return new AgentRuntime(options);
}
