import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { RateLimitingService } from '../src/services/rate-limiting';
import { RateLimitCache } from '../src/utils/rate-limit-cache';

// Mock dependencies
vi.mock('../src/utils/rate-limit-cache');

describe('RateLimitingService', () => {
  let rateLimitingService: RateLimitingService;
  let mockCache: RateLimitCache;

  beforeEach(() => {
    mockCache = new RateLimitCache() as any;
    vi.mocked(RateLimitCache).mockImplementation(() => mockCache);
    rateLimitingService = new RateLimitingService();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('checkRateLimit', () => {
    it('should allow requests within rate limit', async () => {
      const modelId = 'model-1';
      const apiKeyId = 'key-1';
      const tokens = 100;

      // Mock cache to return no existing usage
      vi.mocked(mockCache.get).mockReturnValue(undefined);
      vi.mocked(mockCache.set).mockImplementation(() => {});

      const result = await rateLimitingService.checkRateLimit(modelId, apiKeyId, tokens);

      expect(result).toBe(true);
      expect(mockCache.get).toHaveBeenCalled();
      expect(mockCache.set).toHaveBeenCalled();
    });

    it('should deny requests exceeding rate limit', async () => {
      const modelId = 'model-1';
      const apiKeyId = 'key-1';
      const tokens = 1000;

      // Mock cache to return high existing usage
      vi.mocked(mockCache.get).mockReturnValue({
        requests: 100,
        tokens: 50000,
        windowStart: Date.now() - 30000 // 30 seconds ago
      });

      const result = await rateLimitingService.checkRateLimit(modelId, apiKeyId, tokens);

      expect(result).toBe(false);
    });

    it('should reset counter for new time windows', async () => {
      const modelId = 'model-1';
      const apiKeyId = 'key-1';
      const tokens = 100;

      // Mock cache to return old usage (beyond window)
      vi.mocked(mockCache.get).mockReturnValue({
        requests: 100,
        tokens: 50000,
        windowStart: Date.now() - 70 * 1000 // 70 seconds ago (beyond 1-minute window)
      });

      const result = await rateLimitingService.checkRateLimit(modelId, apiKeyId, tokens);

      expect(result).toBe(true);
      expect(mockCache.set).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          requests: 1,
          tokens: tokens
        }),
        expect.any(Number)
      );
    });
  });

  describe('updateUsage', () => {
    it('should update usage statistics', async () => {
      const modelId = 'model-1';
      const apiKeyId = 'key-1';
      const tokens = 150;

      vi.mocked(mockCache.get).mockReturnValue({
        requests: 5,
        tokens: 500,
        windowStart: Date.now() - 30000
      });

      await rateLimitingService.updateUsage(modelId, apiKeyId, tokens);

      expect(mockCache.set).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          requests: 6,
          tokens: 650
        }),
        expect.any(Number)
      );
    });

    it('should create new usage record if none exists', async () => {
      const modelId = 'model-1';
      const apiKeyId = 'key-1';
      const tokens = 200;

      vi.mocked(mockCache.get).mockReturnValue(undefined);

      await rateLimitingService.updateUsage(modelId, apiKeyId, tokens);

      expect(mockCache.set).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          requests: 1,
          tokens: 200
        }),
        expect.any(Number)
      );
    });
  });

  describe('getCurrentUsage', () => {
    it('should return current usage statistics', async () => {
      const modelId = 'model-1';
      const apiKeyId = 'key-1';

      const mockUsage = {
        requests: 10,
        tokens: 1500,
        windowStart: Date.now() - 40000
      };

      vi.mocked(mockCache.get).mockReturnValue(mockUsage);

      const result = await rateLimitingService.getCurrentUsage(modelId, apiKeyId);

      expect(result).toEqual(mockUsage);
    });

    it('should return null for non-existent usage', async () => {
      const modelId = 'model-1';
      const apiKeyId = 'key-1';

      vi.mocked(mockCache.get).mockReturnValue(undefined);

      const result = await rateLimitingService.getCurrentUsage(modelId, apiKeyId);

      expect(result).toBeNull();
    });
  });

  describe('syncToDatabase', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should sync usage data to database periodically', async () => {
      const syncSpy = vi.spyOn(rateLimitingService as any, 'syncUsageToDatabase')
        .mockResolvedValue(undefined);

      rateLimitingService.startSyncScheduler(1000); // 1 second interval

      // Fast forward time
      vi.advanceTimersByTime(1100);

      expect(syncSpy).toHaveBeenCalled();
    });
  });

  describe('Error Handling', () => {
    it('should handle cache errors gracefully', async () => {
      const modelId = 'model-1';
      const apiKeyId = 'key-1';
      const tokens = 100;

      vi.mocked(mockCache.get).mockImplementation(() => {
        throw new Error('Cache error');
      });

      // Should not throw and should default to allowing the request
      const result = await rateLimitingService.checkRateLimit(modelId, apiKeyId, tokens);

      expect(result).toBe(true);
    });

    it('should handle invalid parameters', async () => {
      await expect(
        rateLimitingService.checkRateLimit('', 'key-1', 100)
      ).rejects.toThrow('Model ID is required');

      await expect(
        rateLimitingService.checkRateLimit('model-1', '', 100)
      ).rejects.toThrow('API Key ID is required');

      await expect(
        rateLimitingService.checkRateLimit('model-1', 'key-1', -100)
      ).rejects.toThrow('Token count must be positive');
    });
  });
});