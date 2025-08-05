import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CacheManager } from '../src/utils/cache';

describe('CacheManager', () => {
  let cacheManager: CacheManager;

  beforeEach(() => {
    cacheManager = new CacheManager();
  });

  afterEach(() => {
    cacheManager.clear();
  });

  describe('Basic Operations', () => {
    it('should set and get values', () => {
      const key = 'test-key';
      const value = { data: 'test-data' };

      cacheManager.set(key, value, 1000);
      const retrieved = cacheManager.get(key);

      expect(retrieved).toEqual(value);
    });

    it('should return undefined for non-existent keys', () => {
      const result = cacheManager.get('non-existent-key');
      expect(result).toBeUndefined();
    });

    it('should delete values', () => {
      const key = 'test-key';
      const value = 'test-value';

      cacheManager.set(key, value, 1000);
      expect(cacheManager.get(key)).toBe(value);

      cacheManager.delete(key);
      expect(cacheManager.get(key)).toBeUndefined();
    });

    it('should check if key exists', () => {
      const key = 'test-key';
      const value = 'test-value';

      expect(cacheManager.has(key)).toBe(false);

      cacheManager.set(key, value, 1000);
      expect(cacheManager.has(key)).toBe(true);

      cacheManager.delete(key);
      expect(cacheManager.has(key)).toBe(false);
    });

    it('should clear all values', () => {
      cacheManager.set('key1', 'value1', 1000);
      cacheManager.set('key2', 'value2', 1000);

      expect(cacheManager.has('key1')).toBe(true);
      expect(cacheManager.has('key2')).toBe(true);

      cacheManager.clear();

      expect(cacheManager.has('key1')).toBe(false);
      expect(cacheManager.has('key2')).toBe(false);
    });
  });

  describe('TTL (Time To Live)', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should expire values after TTL', () => {
      const key = 'test-key';
      const value = 'test-value';
      const ttl = 1000; // 1 second

      cacheManager.set(key, value, ttl);
      expect(cacheManager.get(key)).toBe(value);

      // Fast forward time by 1.1 seconds
      vi.advanceTimersByTime(1100);

      expect(cacheManager.get(key)).toBeUndefined();
    });

    it('should not expire values before TTL', () => {
      const key = 'test-key';
      const value = 'test-value';
      const ttl = 2000; // 2 seconds

      cacheManager.set(key, value, ttl);
      expect(cacheManager.get(key)).toBe(value);

      // Fast forward time by 1 second
      vi.advanceTimersByTime(1000);

      expect(cacheManager.get(key)).toBe(value);
    });

    it('should cleanup expired items', () => {
      const ttl = 1000;
      
      cacheManager.set('key1', 'value1', ttl);
      cacheManager.set('key2', 'value2', ttl * 2);

      // Fast forward time by 1.1 seconds
      vi.advanceTimersByTime(1100);

      // Trigger cleanup
      cacheManager.cleanup();

      expect(cacheManager.has('key1')).toBe(false);
      expect(cacheManager.has('key2')).toBe(true);
    });
  });

  describe('Statistics', () => {
    it('should track cache statistics', () => {
      const stats = cacheManager.getStats();
      
      expect(stats.size).toBe(0);
      expect(stats.hits).toBe(0);
      expect(stats.misses).toBe(0);

      // Set some values
      cacheManager.set('key1', 'value1', 1000);
      cacheManager.set('key2', 'value2', 1000);

      const statsAfterSet = cacheManager.getStats();
      expect(statsAfterSet.size).toBe(2);

      // Hit
      cacheManager.get('key1');
      
      // Miss
      cacheManager.get('non-existent');

      const finalStats = cacheManager.getStats();
      expect(finalStats.hits).toBe(1);
      expect(finalStats.misses).toBe(1);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid TTL values', () => {
      expect(() => {
        cacheManager.set('key', 'value', -1);
      }).toThrow('TTL must be a positive number');

      expect(() => {
        cacheManager.set('key', 'value', 0);
      }).toThrow('TTL must be a positive number');
    });

    it('should handle null/undefined keys', () => {
      expect(() => {
        cacheManager.set(null as any, 'value', 1000);
      }).toThrow();

      expect(() => {
        cacheManager.set(undefined as any, 'value', 1000);
      }).toThrow();
    });
  });
});