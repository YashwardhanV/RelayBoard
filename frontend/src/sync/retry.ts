export function retryDelayMs(attempt: number): number { return Math.min(16_000, 1_000 * 2 ** Math.max(0, attempt - 1)); }

