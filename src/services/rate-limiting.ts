import { TimeWindow, RateLimit } from '../types';
import { UsageRecordModel, ModelModel } from '../models';
import { RateLimitCache, RateLimitUsage } from '../utils';

export class RateLimitingService {
  private usageRecordModel: UsageRecordModel;
  private modelModel: ModelModel;
  private rateLimitCache: RateLimitCache;
  private syncInterval: number;
  private syncTimer?: NodeJS.Timeout;

  constructor(
    usageRecordModel: UsageRecordModel,
    modelModel: ModelModel,
    rateLimitCache: RateLimitCache,
    syncInterval: number = 60000
  ) {
    this.usageRecordModel = usageRecordModel;
    this.modelModel = modelModel;
    this.rateLimitCache = rateLimitCache;
    this.syncInterval = syncInterval;
    this.startSyncTimer();
  }

  async checkRateLimit(
    modelId: string,
    apiKeyId: string,
    additionalTokens: number = 0,
    additionalRequests: number = 1
  ): Promise<RateLimitCheckResult> {
    const model = await this.modelModel.findById(modelId);
    if (!model || !model.isActive) {
      return {
        allowed: false,
        reason: 'Model not found or inactive',
        limits: []
      };
    }

    const failedLimits: FailedLimit[] = [];
    
    for (const limit of model.rateLimits) {
      const passed = this.rateLimitCache.isWithinLimits(
        modelId,
        apiKeyId,
        limit.timeWindow,
        limit.requestLimit,
        limit.tokenLimit,
        additionalRequests,
        additionalTokens
      );

      if (!passed) {
        const currentUsage = this.rateLimitCache.getCurrentUsage(
          modelId,
          apiKeyId,
          limit.timeWindow
        );

        failedLimits.push({
          timeWindow: limit.timeWindow,
          requestLimit: limit.requestLimit,
          tokenLimit: limit.tokenLimit,
          currentRequests: currentUsage.requestCount,
          currentTokens: currentUsage.tokenCount,
          windowStart: new Date(currentUsage.windowStart),
          nextWindowStart: this.getNextWindowStart(currentUsage.windowStart, limit.timeWindow)
        });
      }
    }

    return {
      allowed: failedLimits.length === 0,
      reason: failedLimits.length > 0 ? 'Rate limit exceeded' : undefined,
      limits: failedLimits
    };
  }

  async recordUsage(
    modelId: string,
    apiKeyId: string,
    tokenCount: number = 0,
    requestCount: number = 1
  ): Promise<void> {
    const model = await this.modelModel.findById(modelId);
    if (!model) {
      throw new Error('Model not found');
    }

    for (const limit of model.rateLimits) {
      this.rateLimitCache.incrementUsage(
        modelId,
        apiKeyId,
        limit.timeWindow,
        requestCount,
        tokenCount
      );
    }
  }

  async getCurrentUsage(
    modelId: string,
    apiKeyId: string
  ): Promise<Record<TimeWindow, RateLimitUsage>> {
    return this.rateLimitCache.getAllUsage(modelId, apiKeyId);
  }

  async getUsageHistory(
    modelId: string,
    apiKeyId: string,
    timeWindow: TimeWindow,
    limit?: number
  ): Promise<UsageHistoryRecord[]> {
    const records = await this.usageRecordModel.findByModelApiKey(
      modelId,
      apiKeyId,
      timeWindow,
      limit
    );

    return records.map(record => ({
      windowStart: record.windowStart,
      windowEnd: this.getWindowEnd(record.windowStart, timeWindow),
      requestCount: record.requestCount,
      tokenCount: record.tokenCount,
      timeWindow: timeWindow
    }));
  }

  async resetUsage(
    modelId: string,
    apiKeyId: string,
    timeWindow?: TimeWindow
  ): Promise<void> {
    if (timeWindow) {
      this.rateLimitCache.resetWindow(modelId, apiKeyId, timeWindow);
    } else {
      const windows: TimeWindow[] = ['1min', '1hour', '1day', '1month'];
      for (const window of windows) {
        this.rateLimitCache.resetWindow(modelId, apiKeyId, window);
      }
    }
  }

  async syncToDatabase(): Promise<SyncResult> {
    const pairs = this.rateLimitCache.getModelApiKeyPairs();
    let syncedCount = 0;
    let errorCount = 0;
    const errors: string[] = [];

    for (const { modelId, apiKeyId } of pairs) {
      try {
        const allUsage = this.rateLimitCache.getAllUsage(modelId, apiKeyId);
        
        for (const [timeWindow, usage] of Object.entries(allUsage)) {
          if (usage && (usage.requestCount > 0 || usage.tokenCount > 0)) {
            await this.usageRecordModel.incrementUsage(
              modelId,
              apiKeyId,
              new Date(usage.windowStart),
              timeWindow as TimeWindow,
              usage.requestCount,
              usage.tokenCount
            );
            syncedCount++;
          }
        }
      } catch (error) {
        errorCount++;
        errors.push(`Failed to sync ${modelId}:${apiKeyId} - ${error}`);
      }
    }

    return {
      syncedRecords: syncedCount,
      errors: errorCount,
      errorMessages: errors,
      timestamp: new Date()
    };
  }

  async cleanupExpiredRecords(maxAge: number = 90 * 24 * 60 * 60 * 1000): Promise<number> {
    const cutoffDate = new Date(Date.now() - maxAge);
    return this.usageRecordModel.deleteOldRecords(cutoffDate);
  }

  async getStats(): Promise<RateLimitStats> {
    const pairs = this.rateLimitCache.getModelApiKeyPairs();
    let totalUsageRecords = 0;
    let activeWindows = 0;
    
    const now = Date.now();
    const recentThreshold = 5 * 60 * 1000;

    for (const { modelId, apiKeyId } of pairs) {
      const usage = this.rateLimitCache.getAllUsage(modelId, apiKeyId);
      
      for (const [, usageData] of Object.entries(usage)) {
        if (usageData) {
          totalUsageRecords++;
          if (now - usageData.windowStart < recentThreshold) {
            activeWindows++;
          }
        }
      }
    }

    return {
      totalPairs: pairs.length,
      totalUsageRecords,
      activeWindows,
      cacheSize: this.rateLimitCache.cleanupExpiredWindows(),
      lastSync: new Date()
    };
  }

  async getDetailedUsage(
    modelId: string,
    apiKeyId: string
  ): Promise<DetailedUsageReport> {
    const model = await this.modelModel.findById(modelId);
    if (!model) {
      throw new Error('Model not found');
    }

    const currentUsage = this.rateLimitCache.getAllUsage(modelId, apiKeyId);
    const limits = model.rateLimits;

    const windowReports: WindowUsageReport[] = [];

    for (const limit of limits) {
      const usage = currentUsage[limit.timeWindow];
      
      windowReports.push({
        timeWindow: limit.timeWindow,
        currentRequests: usage?.requestCount || 0,
        currentTokens: usage?.tokenCount || 0,
        requestLimit: limit.requestLimit,
        tokenLimit: limit.tokenLimit,
        requestUtilization: limit.requestLimit ? 
          ((usage?.requestCount || 0) / limit.requestLimit) * 100 : 0,
        tokenUtilization: limit.tokenLimit ? 
          ((usage?.tokenCount || 0) / limit.tokenLimit) * 100 : 0,
        windowStart: usage ? new Date(usage.windowStart) : new Date(),
        nextReset: usage ? 
          this.getNextWindowStart(usage.windowStart, limit.timeWindow) : new Date()
      });
    }

    return {
      modelId,
      apiKeyId,
      modelName: model.name,
      windows: windowReports,
      generatedAt: new Date()
    };
  }

  destroy(): void {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
    }
  }

  private startSyncTimer(): void {
    this.syncTimer = setInterval(async () => {
      try {
        await this.syncToDatabase();
      } catch (error) {
        console.error('Failed to sync rate limit data:', error);
      }
    }, this.syncInterval);
  }

  private getNextWindowStart(currentWindowStart: number, timeWindow: TimeWindow): Date {
    const current = new Date(currentWindowStart);
    
    switch (timeWindow) {
      case '1min':
        return new Date(current.getTime() + 60 * 1000);
      case '1hour':
        return new Date(current.getTime() + 60 * 60 * 1000);
      case '1day':
        return new Date(current.getTime() + 24 * 60 * 60 * 1000);
      case '1month': {
        const nextMonth = new Date(current);
        nextMonth.setMonth(nextMonth.getMonth() + 1);
        return nextMonth;
      }
      default:
        return new Date(current.getTime() + 60 * 60 * 1000);
    }
  }

  private getWindowEnd(windowStart: Date, timeWindow: TimeWindow): Date {
    switch (timeWindow) {
      case '1min':
        return new Date(windowStart.getTime() + 60 * 1000);
      case '1hour':
        return new Date(windowStart.getTime() + 60 * 60 * 1000);
      case '1day':
        return new Date(windowStart.getTime() + 24 * 60 * 60 * 1000);
      case '1month': {
        const endMonth = new Date(windowStart);
        endMonth.setMonth(endMonth.getMonth() + 1);
        return endMonth;
      }
      default:
        return new Date(windowStart.getTime() + 60 * 60 * 1000);
    }
  }
}

export interface RateLimitCheckResult {
  allowed: boolean;
  reason?: string;
  limits: FailedLimit[];
}

export interface FailedLimit {
  timeWindow: TimeWindow;
  requestLimit?: number;
  tokenLimit?: number;
  currentRequests: number;
  currentTokens: number;
  windowStart: Date;
  nextWindowStart: Date;
}

export interface UsageHistoryRecord {
  windowStart: Date;
  windowEnd: Date;
  requestCount: number;
  tokenCount: number;
  timeWindow: TimeWindow;
}

export interface SyncResult {
  syncedRecords: number;
  errors: number;
  errorMessages: string[];
  timestamp: Date;
}

export interface RateLimitStats {
  totalPairs: number;
  totalUsageRecords: number;
  activeWindows: number;
  cacheSize: number;
  lastSync: Date;
}

export interface DetailedUsageReport {
  modelId: string;
  apiKeyId: string;
  modelName: string;
  windows: WindowUsageReport[];
  generatedAt: Date;
}

export interface WindowUsageReport {
  timeWindow: TimeWindow;
  currentRequests: number;
  currentTokens: number;
  requestLimit?: number;
  tokenLimit?: number;
  requestUtilization: number;
  tokenUtilization: number;
  windowStart: Date;
  nextReset: Date;
}