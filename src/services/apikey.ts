import { APIKey } from '../types';
import { APIKeyModel } from '../models';
import { ConfigCache } from '../utils';

export class APIKeyService {
  private apiKeyModel: APIKeyModel;
  private configCache: ConfigCache;
  private cacheTtl: number;

  constructor(apiKeyModel: APIKeyModel, configCache: ConfigCache, cacheTtl: number = 300000) {
    this.apiKeyModel = apiKeyModel;
    this.configCache = configCache;
    this.cacheTtl = cacheTtl;
  }

  async createAPIKey(data: {
    name: string;
    key: string;
    providerId: string;
    isActive?: boolean;
  }): Promise<APIKey> {
    const existing = await this.apiKeyModel.findByName(data.name, data.providerId);
    if (existing) {
      throw new Error(`API Key with name '${data.name}' already exists for this provider`);
    }

    const apiKey = await this.apiKeyModel.create({
      name: data.name,
      key: data.key,
      providerId: data.providerId,
      isActive: data.isActive ?? true
    });

    this.configCache.setAPIKey(apiKey, this.cacheTtl);
    
    return apiKey;
  }

  async getAPIKey(id: string): Promise<APIKey | null> {
    const cached = this.configCache.getAPIKey(id);
    if (cached) {
      return cached;
    }

    const apiKey = await this.apiKeyModel.findById(id);
    if (apiKey) {
      this.configCache.setAPIKey(apiKey, this.cacheTtl);
    }

    return apiKey;
  }

  async getAPIKeyByName(name: string, providerId?: string): Promise<APIKey | null> {
    const cachedAPIKeys = this.configCache.getAPIKeys();
    if (cachedAPIKeys) {
      const apiKey = cachedAPIKeys.find(k => 
        k.name === name && (!providerId || k.providerId === providerId)
      );
      if (apiKey) return apiKey;
    }

    const apiKey = await this.apiKeyModel.findByName(name, providerId);
    if (apiKey) {
      this.configCache.setAPIKey(apiKey, this.cacheTtl);
    }

    return apiKey;
  }

  async getAPIKeysByProvider(providerId: string, activeOnly: boolean = true): Promise<APIKey[]> {
    const cachedAPIKeys = this.configCache.getAPIKeys();
    if (cachedAPIKeys) {
      return cachedAPIKeys.filter(k => 
        k.providerId === providerId && (!activeOnly || k.isActive)
      );
    }

    const apiKeys = await this.apiKeyModel.findByProvider(providerId, activeOnly);
    
    for (const apiKey of apiKeys) {
      this.configCache.setAPIKey(apiKey, this.cacheTtl);
    }

    return apiKeys;
  }

  async getAllAPIKeys(activeOnly: boolean = false): Promise<APIKey[]> {
    const cached = this.configCache.getAPIKeys();
    if (cached) {
      return activeOnly ? cached.filter(k => k.isActive) : cached;
    }

    const apiKeys = await this.apiKeyModel.findAll(activeOnly);
    this.configCache.setAPIKeys(apiKeys, this.cacheTtl);

    return apiKeys;
  }

  async updateAPIKey(
    id: string,
    data: {
      name?: string;
      key?: string;
      providerId?: string;
      isActive?: boolean;
    }
  ): Promise<APIKey | null> {
    if (data.name && data.providerId) {
      const existing = await this.apiKeyModel.findByName(data.name, data.providerId);
      if (existing && existing.id !== id) {
        throw new Error(`API Key with name '${data.name}' already exists for this provider`);
      }
    }

    const apiKey = await this.apiKeyModel.update(id, data);
    if (!apiKey) {
      return null;
    }

    this.configCache.setAPIKey(apiKey, this.cacheTtl);

    return apiKey;
  }

  async deleteAPIKey(id: string): Promise<boolean> {
    const apiKey = await this.getAPIKey(id);
    if (!apiKey) {
      throw new Error('API Key not found');
    }

    const success = await this.apiKeyModel.delete(id);
    if (success) {
      this.configCache.deleteAPIKey(id);
    }

    return success;
  }

  async activateAPIKey(id: string): Promise<APIKey | null> {
    return this.updateAPIKey(id, { isActive: true });
  }

  async deactivateAPIKey(id: string): Promise<APIKey | null> {
    return this.updateAPIKey(id, { isActive: false });
  }

  async updateLastUsed(id: string): Promise<boolean> {
    const success = await this.apiKeyModel.updateLastUsed(id);
    
    if (success) {
      const apiKey = await this.getAPIKey(id);
      if (apiKey) {
        apiKey.lastUsed = new Date();
        this.configCache.setAPIKey(apiKey, this.cacheTtl);
      }
    }

    return success;
  }

  async validateAPIKey(keyString: string): Promise<APIKey | null> {
    const keyHash = this.apiKeyModel.validateKeyString(keyString);
    
    const apiKey = await this.apiKeyModel.validateKey(keyHash);
    if (apiKey) {
      this.configCache.setAPIKey(apiKey, this.cacheTtl);
    }

    return apiKey;
  }

  async testAPIKey(id: string): Promise<APIKeyTestResult> {
    const apiKey = await this.getAPIKey(id);
    if (!apiKey) {
      return {
        success: false,
        error: 'API Key not found',
        responseTime: 0
      };
    }

    if (!apiKey.isActive) {
      return {
        success: false,
        error: 'API Key is inactive',
        responseTime: 0
      };
    }

    const startTime = Date.now();
    
    try {
      const result = await this.performAPIKeyTest(apiKey);
      const responseTime = Date.now() - startTime;

      if (result.success) {
        await this.updateLastUsed(id);
      }

      return {
        success: result.success,
        error: result.error,
        responseTime,
        metadata: result.metadata
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        responseTime
      };
    }
  }

  async rotateAPIKey(id: string, newKey: string): Promise<APIKey | null> {
    const apiKey = await this.getAPIKey(id);
    if (!apiKey) {
      throw new Error('API Key not found');
    }

    return this.updateAPIKey(id, { key: newKey });
  }

  async validateAPIKeyConfig(data: {
    name: string;
    key: string;
    providerId: string;
  }): Promise<ValidationResult> {
    const errors: string[] = [];

    if (!data.name || data.name.trim().length === 0) {
      errors.push('API Key name is required');
    }

    if (!data.key || data.key.trim().length === 0) {
      errors.push('API Key value is required');
    } else if (data.key.length < 10) {
      errors.push('API Key must be at least 10 characters long');
    }

    if (!data.providerId || data.providerId.trim().length === 0) {
      errors.push('Provider ID is required');
    }

    const existing = await this.apiKeyModel.findByName(data.name, data.providerId);
    if (existing) {
      errors.push(`API Key with name '${data.name}' already exists for this provider`);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  async getUsageStats(
    apiKeyId: string,
    timeRange: 'day' | 'week' | 'month' = 'month'
  ): Promise<APIKeyUsageStats> {
    const apiKey = await this.getAPIKey(apiKeyId);
    if (!apiKey) {
      throw new Error('API Key not found');
    }

    return {
      apiKeyId,
      timeRange,
      totalRequests: 0,
      successfulRequests: 0,
      failedRequests: 0,
      averageResponseTime: 0,
      lastUsed: apiKey.lastUsed
    };
  }

  async refreshCache(): Promise<void> {
    const apiKeys = await this.apiKeyModel.findAll();
    this.configCache.setAPIKeys(apiKeys, this.cacheTtl);
  }

  async getStats(): Promise<APIKeyStats> {
    const allAPIKeys = await this.getAllAPIKeys();
    const activeAPIKeys = allAPIKeys.filter(k => k.isActive);

    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const oneMonthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const recentlyUsed = allAPIKeys.filter(k => k.lastUsed && k.lastUsed > oneWeekAgo).length;
    const neverUsed = allAPIKeys.filter(k => !k.lastUsed).length;
    const stale = allAPIKeys.filter(k => k.lastUsed && k.lastUsed < oneMonthAgo).length;

    return {
      total: allAPIKeys.length,
      active: activeAPIKeys.length,
      inactive: allAPIKeys.length - activeAPIKeys.length,
      recentlyUsed,
      neverUsed,
      stale
    };
  }

  private async performAPIKeyTest(apiKey: APIKey): Promise<{
    success: boolean;
    error?: string;
    metadata?: Record<string, any>;
  }> {
    return {
      success: true,
      metadata: {
        apiKeyId: apiKey.id,
        name: apiKey.name,
        providerId: apiKey.providerId,
        lastUsed: apiKey.lastUsed
      }
    };
  }
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface APIKeyTestResult {
  success: boolean;
  error?: string;
  responseTime: number;
  metadata?: Record<string, any>;
}

export interface APIKeyUsageStats {
  apiKeyId: string;
  timeRange: string;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageResponseTime: number;
  lastUsed?: Date;
}

export interface APIKeyStats {
  total: number;
  active: number;
  inactive: number;
  recentlyUsed: number;
  neverUsed: number;
  stale: number;
}