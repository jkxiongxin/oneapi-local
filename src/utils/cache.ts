import { CacheItem } from '../types';

export class MemoryCache {
  private cache = new Map<string, CacheItem>();
  private cleanupTimer?: NodeJS.Timeout;
  private cleanupInterval: number;
  private defaultTtl: number;

  constructor(cleanupInterval: number = 60000, defaultTtl: number = 3600000) {
    this.cleanupInterval = cleanupInterval;
    this.defaultTtl = defaultTtl;
    this.startCleanup();
  }

  set<T>(key: string, value: T, ttl?: number): void {
    const actualTtl = ttl ?? this.defaultTtl;
    this.cache.set(key, {
      value,
      ttl: actualTtl,
      createdAt: Date.now()
    });
  }

  get<T>(key: string): T | null {
    const item = this.cache.get(key);
    if (!item) return null;

    if (this.isExpired(item)) {
      this.cache.delete(key);
      return null;
    }

    return item.value as T;
  }

  has(key: string): boolean {
    const item = this.cache.get(key);
    if (!item) return false;

    if (this.isExpired(item)) {
      this.cache.delete(key);
      return false;
    }

    return true;
  }

  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }

  keys(): string[] {
    return Array.from(this.cache.keys());
  }

  values<T>(): T[] {
    const result: T[] = [];
    for (const [key, item] of this.cache.entries()) {
      if (this.isExpired(item)) {
        this.cache.delete(key);
      } else {
        result.push(item.value as T);
      }
    }
    return result;
  }

  increment(key: string, amount: number = 1): number {
    const current = this.get<number>(key) || 0;
    const newValue = current + amount;
    this.set(key, newValue);
    return newValue;
  }

  decrement(key: string, amount: number = 1): number {
    const current = this.get<number>(key) || 0;
    const newValue = Math.max(0, current - amount);
    this.set(key, newValue);
    return newValue;
  }

  getOrSet<T>(key: string, factory: () => T | Promise<T>, ttl?: number): T | Promise<T> {
    const existing = this.get<T>(key);
    if (existing !== null) {
      return existing;
    }

    const value = factory();
    if (value instanceof Promise) {
      return value.then(resolvedValue => {
        this.set(key, resolvedValue, ttl);
        return resolvedValue;
      });
    } else {
      this.set(key, value, ttl);
      return value;
    }
  }

  getTtl(key: string): number | null {
    const item = this.cache.get(key);
    if (!item) return null;

    if (this.isExpired(item)) {
      this.cache.delete(key);
      return null;
    }

    return Math.max(0, item.ttl - (Date.now() - item.createdAt));
  }

  extend(key: string, additionalTtl: number): boolean {
    const item = this.cache.get(key);
    if (!item) return false;

    if (this.isExpired(item)) {
      this.cache.delete(key);
      return false;
    }

    item.ttl += additionalTtl;
    return true;
  }

  cleanup(): number {
    let removedCount = 0;
    const now = Date.now();

    for (const [key, item] of this.cache.entries()) {
      if (now - item.createdAt > item.ttl) {
        this.cache.delete(key);
        removedCount++;
      }
    }

    return removedCount;
  }

  getStats(): CacheStats {
    const now = Date.now();
    let expiredCount = 0;
    let totalSize = 0;

    for (const [, item] of this.cache.entries()) {
      totalSize++;
      if (now - item.createdAt > item.ttl) {
        expiredCount++;
      }
    }

    return {
      totalEntries: totalSize,
      expiredEntries: expiredCount,
      validEntries: totalSize - expiredCount,
      hitRate: 0,
      memoryUsage: this.estimateMemoryUsage()
    };
  }

  updateHitRate(hits: number, total: number): void {
    const stats = this.getStats();
    stats.hitRate = total > 0 ? hits / total : 0;
  }

  private isExpired(item: CacheItem): boolean {
    return Date.now() - item.createdAt > item.ttl;
  }

  private startCleanup(): void {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, this.cleanupInterval);
  }

  private estimateMemoryUsage(): number {
    let size = 0;
    for (const [key, item] of this.cache.entries()) {
      size += key.length * 2;
      size += JSON.stringify(item.value).length * 2;
      size += 24;
    }
    return size;
  }

  destroy(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    this.clear();
  }
}

export interface CacheStats {
  totalEntries: number;
  expiredEntries: number;
  validEntries: number;
  hitRate: number;
  memoryUsage: number;
}

let cacheInstance: MemoryCache | null = null;

export function initCache(cleanupInterval?: number, defaultTtl?: number): MemoryCache {
  if (!cacheInstance) {
    cacheInstance = new MemoryCache(cleanupInterval, defaultTtl);
  }
  return cacheInstance;
}

export function getCache(): MemoryCache {
  if (!cacheInstance) {
    throw new Error('Cache not initialized. Call initCache first.');
  }
  return cacheInstance;
}

export function destroyCache(): void {
  if (cacheInstance) {
    cacheInstance.destroy();
    cacheInstance = null;
  }
}

/**
 * CacheManager 类 - 为测试兼容性提供的包装器
 */
export class CacheManager extends MemoryCache {
  constructor(cleanupInterval?: number, defaultTtl?: number) {
    super(cleanupInterval, defaultTtl);
  }

  /**
   * 覆盖 get 方法以返回 undefined 而不是 null（测试兼容性）
   */
  get<T>(key: string): T | undefined {
    const result = super.get<T>(key);
    return result === null ? undefined : result;
  }
}