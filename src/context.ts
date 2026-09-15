import type { RuntimeEvent } from './events.js';
import type { RuntimeTaskSnapshot } from './task.js';
import type { RuntimeToolRegistry } from './tools.js';

export interface RuntimeStateStore {
  get<TValue = unknown>(key: string): Promise<TValue | undefined> | TValue | undefined;
  set<TValue = unknown>(key: string, value: TValue): Promise<void> | void;
  delete(key: string): Promise<void> | void;
}

export interface RuntimeContext {
  task: RuntimeTaskSnapshot;
  signal?: AbortSignal;
  state: RuntimeStateStore;
  tools: RuntimeToolRegistry;
  emit(event: RuntimeEvent): Promise<void>;
  callTool<TInput = unknown, TOutput = unknown>(name: string, input: TInput): Promise<TOutput>;
}

export class InMemoryRuntimeStateStore implements RuntimeStateStore {
  readonly #values = new Map<string, unknown>();

  get<TValue = unknown>(key: string): TValue | undefined {
    return this.#values.get(key) as TValue | undefined;
  }

  set<TValue = unknown>(key: string, value: TValue): void {
    this.#values.set(key, value);
  }

  delete(key: string): void {
    this.#values.delete(key);
  }
}
