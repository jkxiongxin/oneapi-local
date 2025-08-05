import { TimeWindow } from '../types';
import { MemoryCache } from './cache';

export interface RateLimitUsage {
  requestCount: number;
  tokenCount: number;
  windowStart: number;
}

export class RateLimitCache {
  private cache: MemoryCache;

  constructor(cache: MemoryCache) {
    this.cache = cache;
  }

  getCacheKey(modelId: string, apiKeyId: string, window: TimeWindow): string {
    return `rate_limit:${modelId}:${apiKeyId}:${window}`;
  }

  getUsage(modelId: string, apiKeyId: string, window: TimeWindow): RateLimitUsage | null {
    const key = this.getCacheKey(modelId, apiKeyId, window);
    return this.cache.get<RateLimitUsage>(key);
  }

  setUsage(
    modelId: string,
    apiKeyId: string,
    window: TimeWindow,
    usage: RateLimitUsage,
    ttl?: number
  ): void {
    const key = this.getCacheKey(modelId, apiKeyId, window);
    const windowTtl = ttl || this.getWindowTtlMs(window);
    this.cache.set(key, usage, windowTtl);
  }

  incrementUsage(
    modelId: string,
    apiKeyId: string,
    window: TimeWindow,
    requestCount: number = 1,
    tokenCount: number = 0
  ): RateLimitUsage {
    const key = this.getCacheKey(modelId, apiKeyId, window);
    const now = Date.now();
    const windowStart = this.getWindowStart(now, window);
    
    const existing = this.getUsage(modelId, apiKeyId, window);

    if (existing && existing.windowStart === windowStart) {
      const updated: RateLimitUsage = {
        requestCount: existing.requestCount + requestCount,
        tokenCount: existing.tokenCount + tokenCount,
        windowStart: existing.windowStart
      };
      
      this.setUsage(modelId, apiKeyId, window, updated);
      return updated;
    } else {
      const newUsage: RateLimitUsage = {
        requestCount,
        tokenCount,
        windowStart
      };
      
      this.setUsage(modelId, apiKeyId, window, newUsage);
      return newUsage;
    }
  }

  getCurrentUsage(
    modelId: string,
    apiKeyId: string,
    window: TimeWindow,
    currentTime: number = Date.now()
  ): RateLimitUsage {
    const existing = this.getUsage(modelId, apiKeyId, window);
    const windowStart = this.getWindowStart(currentTime, window);

    if (existing && existing.windowStart === windowStart) {
      return existing;
    }

    return {
      requestCount: 0,
      tokenCount: 0,
      windowStart
    };
  }

  isWithinLimits(
    modelId: string,
    apiKeyId: string,
    window: TimeWindow,
    requestLimit?: number,
    tokenLimit?: number,
    additionalRequests: number = 1,
    additionalTokens: number = 0
  ): boolean {
    const usage = this.getCurrentUsage(modelId, apiKeyId, window);

    if (requestLimit && usage.requestCount + additionalRequests > requestLimit) {
      return false;
    }

    if (tokenLimit && usage.tokenCount + additionalTokens > tokenLimit) {
      return false;
    }

    return true;
  }

  resetWindow(modelId: string, apiKeyId: string, window: TimeWindow): void {
    const key = this.getCacheKey(modelId, apiKeyId, window);
    this.cache.delete(key);
  }

  getAllUsage(modelId: string, apiKeyId: string): Record<TimeWindow, RateLimitUsage | null> {
    const windows: TimeWindow[] = ['1min', '1hour', '1day', '1month'];
    const result: Record<TimeWindow, RateLimitUsage | null> = {} as any;

    for (const window of windows) {
      result[window] = this.getCurrentUsage(modelId, apiKeyId, window);
    }

    return result;
  }

  cleanupExpiredWindows(): number {
    return this.cache.cleanup();
  }

  getModelApiKeyPairs(): Array<{ modelId: string; apiKeyId: string }> {
    const keys = this.cache.keys();
    const pairs = new Set<string>();

    for (const key of keys) {
      if (key.startsWith('rate_limit:')) {
        const parts = key.split(':');
        if (parts.length >= 4) {
          const modelId = parts[1];
          const apiKeyId = parts[2];
          pairs.add(`${modelId}:${apiKeyId}`);
        }
      }
    }

    return Array.from(pairs).map(pair => {
      const [modelId, apiKeyId] = pair.split(':');
      return { modelId, apiKeyId };
    });
  }

  private getWindowStart(timestamp: number, window: TimeWindow): number {
    const date = new Date(timestamp);

    switch (window) {
      case '1min':
        return new Date(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          date.getHours(),
          date.getMinutes(),
          0,
          0
        ).getTime();

      case '1hour':
        return new Date(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          date.getHours(),
          0,
          0,
          0
        ).getTime();

      case '1day':
        return new Date(
          date.getFullYear(),
          date.getMonth(),
          date.getDate(),
          0,
          0,
          0,
          0
        ).getTime();

      case '1month':
        return new Date(
          date.getFullYear(),
          date.getMonth(),
          1,
          0,
          0,
          0,
          0
        ).getTime();

      default:
        throw new Error(`Unsupported time window: ${window}`);
    }
  }

  private getWindowTtlMs(window: TimeWindow): number {
    switch (window) {
      case '1min':
        return 2 * 60 * 1000;
      case '1hour':
        return 2 * 60 * 60 * 1000;
      case '1day':
        return 2 * 24 * 60 * 60 * 1000;
      case '1month':
        return 2 * 31 * 24 * 60 * 60 * 1000;
      default:
        return 60 * 60 * 1000;
    }
  }
}