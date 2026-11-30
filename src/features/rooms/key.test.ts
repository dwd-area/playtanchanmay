import { describe, expect, it } from 'vitest';
import { isValidKey, normalizeKey } from './key';

describe('room key', () => {
  it('normalizes to upper case', () => expect(normalizeKey('  friday-night ')).toBe('FRIDAY-NIGHT'));
  it('accepts good keys', () => {
    for (const k of ['friday-night', 'ABCD1234', 'a1-b2-c3-d4', 'x'.repeat(24)]) expect(isValidKey(k)).toBe(true);
  });
  it('rejects short, long and badly formed keys', () => {
    for (const k of ['short', 'x'.repeat(25), '-leading1', 'trailing1-', 'dou--ble11', 'has space1', 'dấu-tiếng-việt', 'sym$bols1', '']) {
      expect(isValidKey(k)).toBe(false);
    }
  });
});
