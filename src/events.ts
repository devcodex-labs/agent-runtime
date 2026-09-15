import type { RuntimeError, RuntimeTaskStatus } from './task.js';

export type RuntimeEventType =
  | 'task.created'
  | 'task.started'
  | 'task.awaiting_input'
  | 'task.recovering'
  | 'task.completed'
  | 'task.failed'
  | 'task.cancelled'
  | 'tool.started'
  | 'tool.completed'
  | 'tool.failed';

export interface RuntimeEvent<TData = unknown> {
  id: string;
  taskId: string;
  type: RuntimeEventType;
  at: string;
  previousStatus?: RuntimeTaskStatus;
  nextStatus?: RuntimeTaskStatus;
  toolName?: string;
  data?: TData;
  error?: RuntimeError;
}

export type RuntimeEventSink = (event: RuntimeEvent) => void | Promise<void>;
