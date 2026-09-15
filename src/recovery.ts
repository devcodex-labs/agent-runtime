import type { RuntimeError } from './task.js';

export type RecoveryDisposition = 'not_needed' | 'recovered' | 'retryable' | 'manual_action' | 'failed';

export interface RecoveryResult {
  disposition: RecoveryDisposition;
  reason?: string;
  error?: RuntimeError;
}

export function recovered(reason?: string): RecoveryResult {
  return { disposition: 'recovered', ...(reason ? { reason } : {}) };
}

export function manualAction(reason: string): RecoveryResult {
  return { disposition: 'manual_action', reason };
}
