export type RuntimeTaskStatus =
  | 'created'
  | 'running'
  | 'awaiting_input'
  | 'recovering'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface RuntimeTask<TInput = unknown> {
  id?: string;
  type: string;
  input?: TInput;
  metadata?: Record<string, unknown>;
}

export interface RuntimeTaskSnapshot<TInput = unknown> {
  id: string;
  type: string;
  input?: TInput;
  metadata: Record<string, unknown>;
  status: RuntimeTaskStatus;
  createdAt: string;
  updatedAt: string;
}

export interface RuntimeResult<TOutput = unknown> {
  task: RuntimeTaskSnapshot;
  output?: TOutput;
}

export interface RuntimeFailure {
  task: RuntimeTaskSnapshot;
  error: RuntimeError;
}

export interface RuntimeError {
  name: string;
  message: string;
  code?: string;
  cause?: unknown;
}

export function normalizeRuntimeError(error: unknown, code?: string): RuntimeError {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      ...(code ? { code } : {}),
      ...(error.cause === undefined ? {} : { cause: error.cause }),
    };
  }

  return {
    name: 'RuntimeError',
    message: String(error),
    ...(code ? { code } : {}),
  };
}
