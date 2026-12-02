import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

describe('loadEnv', () => {
  it('applies safe defaults', () => {
    const env = loadEnv({});
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
  });

  it('reads and converts values', () => {
    const env = loadEnv({ NODE_ENV: 'production', PORT: '8080' });
    expect(env.NODE_ENV).toBe('production');
    expect(env.PORT).toBe(8080);
  });

  it('stops with a clear message on a bad value', () => {
    expect(() => loadEnv({ PORT: 'not-a-number' })).toThrow(/Invalid environment configuration/);
    expect(() => loadEnv({ NODE_ENV: 'qa' })).toThrow(/NODE_ENV/);
  });
});
