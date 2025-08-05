import { MemoryCache } from './cache';

export interface RoutingState {
  currentIndex: number;
  lastUsed: number;
  totalCount: number;
}

export class RoutingCache {
  private cache: MemoryCache;
  private static readonly CACHE_PREFIX = 'routing:';

  constructor(cache: MemoryCache) {
    this.cache = cache;
  }

  private getCacheKey(aggregationName: string): string {
    return RoutingCache.CACHE_PREFIX + aggregationName;
  }

  getRoutingState(aggregationName: string): RoutingState | null {
    const key = this.getCacheKey(aggregationName);
    return this.cache.get<RoutingState>(key);
  }

  setRoutingState(
    aggregationName: string,
    state: RoutingState,
    ttl?: number
  ): void {
    const key = this.getCacheKey(aggregationName);
    this.cache.set(key, state, ttl);
  }

  getNextRoundRobinIndex(
    aggregationName: string,
    totalCount: number,
    ttl?: number
  ): number {
    const key = this.getCacheKey(aggregationName);
    const existing = this.cache.get<RoutingState>(key);
    
    let nextIndex: number;
    
    if (existing && existing.totalCount === totalCount) {
      nextIndex = (existing.currentIndex + 1) % totalCount;
    } else {
      nextIndex = 0;
    }

    const newState: RoutingState = {
      currentIndex: nextIndex,
      lastUsed: Date.now(),
      totalCount
    };

    this.cache.set(key, newState, ttl);
    return nextIndex;
  }

  updateLastUsed(aggregationName: string): void {
    const key = this.getCacheKey(aggregationName);
    const existing = this.cache.get<RoutingState>(key);
    
    if (existing) {
      existing.lastUsed = Date.now();
      this.cache.set(key, existing);
    }
  }

  resetRouting(aggregationName: string): void {
    const key = this.getCacheKey(aggregationName);
    this.cache.delete(key);
  }

  getAllRoutingStates(): Record<string, RoutingState> {
    const keys = this.cache.keys();
    const result: Record<string, RoutingState> = {};

    for (const key of keys) {
      if (key.startsWith(RoutingCache.CACHE_PREFIX)) {
        const aggregationName = key.substring(RoutingCache.CACHE_PREFIX.length);
        const state = this.cache.get<RoutingState>(key);
        if (state) {
          result[aggregationName] = state;
        }
      }
    }

    return result;
  }

  getStats(): RoutingCacheStats {
    const states = this.getAllRoutingStates();
    const now = Date.now();
    let activeCount = 0;
    let staleCount = 0;
    
    const staleTreshold = 5 * 60 * 1000;

    for (const state of Object.values(states)) {
      if (now - state.lastUsed < staleTreshold) {
        activeCount++;
      } else {
        staleCount++;
      }
    }

    return {
      totalAggregations: Object.keys(states).length,
      activeAggregations: activeCount,
      staleAggregations: staleCount,
      lastCleanup: now
    };
  }

  cleanup(maxAge: number = 60 * 60 * 1000): number {
    const keys = this.cache.keys();
    const now = Date.now();
    let cleanedCount = 0;

    for (const key of keys) {
      if (key.startsWith(RoutingCache.CACHE_PREFIX)) {
        const state = this.cache.get<RoutingState>(key);
        if (state && now - state.lastUsed > maxAge) {
          this.cache.delete(key);
          cleanedCount++;
        }
      }
    }

    return cleanedCount;
  }
}

export interface RoutingCacheStats {
  totalAggregations: number;
  activeAggregations: number;
  staleAggregations: number;
  lastCleanup: number;
}