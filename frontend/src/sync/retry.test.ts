import { describe, expect, it } from 'vitest';
import { retryDelayMs } from './retry';
describe('retryDelayMs', () => { it('doubles and caps at 16 seconds', () => { expect([1,2,3,4,5,6].map(retryDelayMs)).toEqual([1000,2000,4000,8000,16000,16000]); }); });

