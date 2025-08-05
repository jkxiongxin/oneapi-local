import { describe, it, expect } from 'vitest';

describe('Types Import Test', () => {
  it('should import basic types', async () => {
    try {
      const types = await import('../src/types');
      expect(types).toBeDefined();
      console.log('Types imported successfully');
    } catch (error) {
      console.error('Error importing types:', error);
      throw error;
    }
  });
});
