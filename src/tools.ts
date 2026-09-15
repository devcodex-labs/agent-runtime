import type { RuntimeContext } from './context.js';
import { normalizeRuntimeError } from './task.js';

export interface RuntimeTool<TInput = unknown, TOutput = unknown> {
  name: string;
  description?: string;
  execute(input: TInput, context: RuntimeContext): TOutput | Promise<TOutput>;
}

export interface RuntimeToolDescriptor {
  name: string;
  description?: string;
}

export class ToolNotFoundError extends Error {
  constructor(name: string) {
    super(`Runtime tool not found: ${name}`);
    this.name = 'ToolNotFoundError';
  }
}

export class RuntimeToolRegistry {
  readonly #tools = new Map<string, RuntimeTool>();

  constructor(tools: RuntimeTool[] = []) {
    for (const tool of tools) {
      this.register(tool);
    }
  }

  register(tool: RuntimeTool): this {
    if (!tool.name.trim()) {
      throw new Error('Runtime tool name is required');
    }

    if (this.#tools.has(tool.name)) {
      throw new Error(`Runtime tool already registered: ${tool.name}`);
    }

    this.#tools.set(tool.name, tool);
    return this;
  }

  get(name: string): RuntimeTool {
    const tool = this.#tools.get(name);

    if (!tool) {
      throw new ToolNotFoundError(name);
    }

    return tool;
  }

  list(): RuntimeToolDescriptor[] {
    return Array.from(this.#tools.values(), (tool) => ({
      name: tool.name,
      ...(tool.description ? { description: tool.description } : {}),
    }));
  }
}

export function defineTool<TInput = unknown, TOutput = unknown>(
  tool: RuntimeTool<TInput, TOutput>,
): RuntimeTool<TInput, TOutput> {
  return tool;
}

export function normalizeToolError(error: unknown) {
  return normalizeRuntimeError(error, 'TOOL_EXECUTION_FAILED');
}
