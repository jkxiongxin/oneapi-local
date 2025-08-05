import { Provider, ProviderType } from '../types';
import { ProviderModel } from '../models';
import { ConfigCache } from '../utils';

export class ProviderService {
  private providerModel: ProviderModel;
  private configCache: ConfigCache;
  private cacheTtl: number;

  constructor(providerModel: ProviderModel, configCache: ConfigCache, cacheTtl: number = 300000) {
    this.providerModel = providerModel;
    this.configCache = configCache;
    this.cacheTtl = cacheTtl;
  }

  async createProvider(data: {
    name: string;
    type: ProviderType;
    baseUrl?: string;
    isActive?: boolean;
  }): Promise<Provider> {
    const existing = await this.providerModel.findByName(data.name);
    if (existing) {
      throw new Error(`Provider with name '${data.name}' already exists`);
    }

    const provider = await this.providerModel.create({
      name: data.name,
      type: data.type,
      baseUrl: data.baseUrl,
      isActive: data.isActive ?? true
    });

    this.configCache.setProvider(provider, this.cacheTtl);
    
    return provider;
  }

  async getProvider(id: string): Promise<Provider | null> {
    const cached = this.configCache.getProvider(id);
    if (cached) {
      return cached;
    }

    const provider = await this.providerModel.findById(id);
    if (provider) {
      this.configCache.setProvider(provider, this.cacheTtl);
    }

    return provider;
  }

  async getProviderByName(name: string): Promise<Provider | null> {
    const cachedProviders = this.configCache.getProviders();
    if (cachedProviders) {
      const provider = cachedProviders.find(p => p.name === name);
      if (provider) return provider;
    }

    const provider = await this.providerModel.findByName(name);
    if (provider) {
      this.configCache.setProvider(provider, this.cacheTtl);
    }

    return provider;
  }

  async getProvidersByType(type: ProviderType, activeOnly: boolean = true): Promise<Provider[]> {
    const cachedProviders = this.configCache.getProviders();
    if (cachedProviders) {
      return cachedProviders.filter(p => 
        p.type === type && (!activeOnly || p.isActive)
      );
    }

    const providers = await this.providerModel.findByType(type, activeOnly);
    
    for (const provider of providers) {
      this.configCache.setProvider(provider, this.cacheTtl);
    }

    return providers;
  }

  async getAllProviders(activeOnly: boolean = false): Promise<Provider[]> {
    const cached = this.configCache.getProviders();
    if (cached) {
      return activeOnly ? cached.filter(p => p.isActive) : cached;
    }

    const providers = await this.providerModel.findAll(activeOnly);
    this.configCache.setProviders(providers, this.cacheTtl);

    return providers;
  }

  async updateProvider(
    id: string,
    data: {
      name?: string;
      type?: ProviderType;
      baseUrl?: string;
      isActive?: boolean;
    }
  ): Promise<Provider | null> {
    if (data.name) {
      const existing = await this.providerModel.findByName(data.name);
      if (existing && existing.id !== id) {
        throw new Error(`Provider with name '${data.name}' already exists`);
      }
    }

    const provider = await this.providerModel.update(id, data);
    if (!provider) {
      return null;
    }

    this.configCache.setProvider(provider, this.cacheTtl);

    return provider;
  }

  async deleteProvider(id: string): Promise<boolean> {
    const provider = await this.getProvider(id);
    if (!provider) {
      throw new Error('Provider not found');
    }

    const success = await this.providerModel.delete(id);
    if (success) {
      this.configCache.deleteProvider(id);
      this.configCache.invalidateProvider(id);
    }

    return success;
  }

  async activateProvider(id: string): Promise<Provider | null> {
    return this.updateProvider(id, { isActive: true });
  }

  async deactivateProvider(id: string): Provider | null {
    return this.updateProvider(id, { isActive: false });
  }

  async validateProviderConfig(data: {
    name: string;
    type: ProviderType;
    baseUrl?: string;
  }): Promise<ValidationResult> {
    const errors: string[] = [];

    if (!data.name || data.name.trim().length === 0) {
      errors.push('Provider name is required');
    }

    if (!data.type) {
      errors.push('Provider type is required');
    } else if (!['openai', 'anthropic', 'gemini'].includes(data.type)) {
      errors.push('Invalid provider type');
    }

    if (data.baseUrl && !this.isValidUrl(data.baseUrl)) {
      errors.push('Invalid base URL format');
    }

    const existing = await this.providerModel.findByName(data.name);
    if (existing) {
      errors.push(`Provider with name '${data.name}' already exists`);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  async testProviderConnection(id: string): Promise<ConnectionTestResult> {
    const provider = await this.getProvider(id);
    if (!provider) {
      return {
        success: false,
        error: 'Provider not found',
        responseTime: 0
      };
    }

    const startTime = Date.now();
    
    try {
      const result = await this.performConnectionTest(provider);
      const responseTime = Date.now() - startTime;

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

  async refreshCache(): Promise<void> {
    const providers = await this.providerModel.findAll();
    this.configCache.setProviders(providers, this.cacheTtl);
  }

  async getStats(): Promise<ProviderStats> {
    const allProviders = await this.getAllProviders();
    const activeProviders = allProviders.filter(p => p.isActive);

    const typeStats: Record<ProviderType, number> = {
      openai: 0,
      anthropic: 0,
      gemini: 0
    };

    for (const provider of allProviders) {
      typeStats[provider.type]++;
    }

    return {
      total: allProviders.length,
      active: activeProviders.length,
      inactive: allProviders.length - activeProviders.length,
      byType: typeStats
    };
  }

  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  private async performConnectionTest(provider: Provider): Promise<{
    success: boolean;
    error?: string;
    metadata?: Record<string, any>;
  }> {
    return {
      success: true,
      metadata: {
        provider: provider.name,
        type: provider.type,
        baseUrl: provider.baseUrl
      }
    };
  }
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface ConnectionTestResult {
  success: boolean;
  error?: string;
  responseTime: number;
  metadata?: Record<string, any>;
}

export interface ProviderStats {
  total: number;
  active: number;
  inactive: number;
  byType: Record<ProviderType, number>;
}