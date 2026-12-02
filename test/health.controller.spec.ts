import { describe, expect, it } from 'vitest';
import { HealthController } from '../src/health/health.controller.js';

describe('HealthController', () => {
  it('reports the service as ok', () => {
    const result = new HealthController().check();
    expect(result.status).toBe('ok');
    expect(result.service).toBe('scalric-api');
    expect(Number.isNaN(Date.parse(result.time))).toBe(false);
  });
});
