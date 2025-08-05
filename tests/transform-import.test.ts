import { describe, it, expect, beforeEach } from 'vitest';

// Test importing transform service step by step
describe('Transform Service Import Test', () => {
  it('should import types successfully', async () => {
    const { RequestType, ProviderType } = await import('../src/types');
    expect(RequestType).toBeDefined();
    expect(ProviderType).toBeDefined();
  });

  it('should import transform service successfully', async () => {
    const { TransformService } = await import('../src/services/transform');
    expect(TransformService).toBeDefined();
    expect(typeof TransformService).toBe('function');
  });

  it('should create transform service instance', async () => {
    const { TransformService } = await import('../src/services/transform');
    const service = new TransformService();
    expect(service).toBeDefined();
    expect(typeof service.transformRequestIn).toBe('function');
    expect(typeof service.transformRequestOut).toBe('function');
    expect(typeof service.transformResponseIn).toBe('function');
    expect(typeof service.transformResponseOut).toBe('function');
  });
});
