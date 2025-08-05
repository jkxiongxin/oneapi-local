import { Provider, Model, APIKey, AggregationModel } from '../types';
import { MemoryCache } from './cache';

export class ConfigCache {
  private cache: MemoryCache;
  private static readonly CACHE_KEYS = {
    PROVIDERS: 'config:providers',
    MODELS: 'config:models',
    API_KEYS: 'config:api_keys',
    AGGREGATIONS: 'config:aggregations',
    PROVIDER_PREFIX: 'config:provider:',
    MODEL_PREFIX: 'config:model:',
    API_KEY_PREFIX: 'config:api_key:',
    AGGREGATION_PREFIX: 'config:aggregation:'
  };

  constructor(cache: MemoryCache) {
    this.cache = cache;
  }

  setProviders(providers: Provider[], ttl?: number): void {
    this.cache.set(ConfigCache.CACHE_KEYS.PROVIDERS, providers, ttl);
    
    for (const provider of providers) {
      this.cache.set(
        ConfigCache.CACHE_KEYS.PROVIDER_PREFIX + provider.id,
        provider,
        ttl
      );
    }
  }

  getProviders(): Provider[] | null {
    return this.cache.get<Provider[]>(ConfigCache.CACHE_KEYS.PROVIDERS);
  }

  getProvider(id: string): Provider | null {
    return this.cache.get<Provider>(ConfigCache.CACHE_KEYS.PROVIDER_PREFIX + id);
  }

  setProvider(provider: Provider, ttl?: number): void {
    this.cache.set(
      ConfigCache.CACHE_KEYS.PROVIDER_PREFIX + provider.id,
      provider,
      ttl
    );
    
    const providers = this.getProviders();
    if (providers) {
      const updatedProviders = providers.filter(p => p.id !== provider.id);
      updatedProviders.push(provider);
      this.setProviders(updatedProviders, ttl);
    }
  }

  deleteProvider(id: string): void {
    this.cache.delete(ConfigCache.CACHE_KEYS.PROVIDER_PREFIX + id);
    
    const providers = this.getProviders();
    if (providers) {
      const updatedProviders = providers.filter(p => p.id !== id);
      this.setProviders(updatedProviders);
    }
  }

  setModels(models: Model[], ttl?: number): void {
    this.cache.set(ConfigCache.CACHE_KEYS.MODELS, models, ttl);
    
    for (const model of models) {
      this.cache.set(
        ConfigCache.CACHE_KEYS.MODEL_PREFIX + model.id,
        model,
        ttl
      );
    }
  }

  getModels(): Model[] | null {
    return this.cache.get<Model[]>(ConfigCache.CACHE_KEYS.MODELS);
  }

  getModel(id: string): Model | null {
    return this.cache.get<Model>(ConfigCache.CACHE_KEYS.MODEL_PREFIX + id);
  }

  setModel(model: Model, ttl?: number): void {
    this.cache.set(
      ConfigCache.CACHE_KEYS.MODEL_PREFIX + model.id,
      model,
      ttl
    );
    
    const models = this.getModels();
    if (models) {
      const updatedModels = models.filter(m => m.id !== model.id);
      updatedModels.push(model);
      this.setModels(updatedModels, ttl);
    }
  }

  deleteModel(id: string): void {
    this.cache.delete(ConfigCache.CACHE_KEYS.MODEL_PREFIX + id);
    
    const models = this.getModels();
    if (models) {
      const updatedModels = models.filter(m => m.id !== id);
      this.setModels(updatedModels);
    }
  }

  setAPIKeys(apiKeys: APIKey[], ttl?: number): void {
    this.cache.set(ConfigCache.CACHE_KEYS.API_KEYS, apiKeys, ttl);
    
    for (const apiKey of apiKeys) {
      this.cache.set(
        ConfigCache.CACHE_KEYS.API_KEY_PREFIX + apiKey.id,
        apiKey,
        ttl
      );
    }
  }

  getAPIKeys(): APIKey[] | null {
    return this.cache.get<APIKey[]>(ConfigCache.CACHE_KEYS.API_KEYS);
  }

  getAPIKey(id: string): APIKey | null {
    return this.cache.get<APIKey>(ConfigCache.CACHE_KEYS.API_KEY_PREFIX + id);
  }

  setAPIKey(apiKey: APIKey, ttl?: number): void {
    this.cache.set(
      ConfigCache.CACHE_KEYS.API_KEY_PREFIX + apiKey.id,
      apiKey,
      ttl
    );
    
    const apiKeys = this.getAPIKeys();
    if (apiKeys) {
      const updatedAPIKeys = apiKeys.filter(k => k.id !== apiKey.id);
      updatedAPIKeys.push(apiKey);
      this.setAPIKeys(updatedAPIKeys, ttl);
    }
  }

  deleteAPIKey(id: string): void {
    this.cache.delete(ConfigCache.CACHE_KEYS.API_KEY_PREFIX + id);
    
    const apiKeys = this.getAPIKeys();
    if (apiKeys) {
      const updatedAPIKeys = apiKeys.filter(k => k.id !== id);
      this.setAPIKeys(updatedAPIKeys);
    }
  }

  setAggregations(aggregations: AggregationModel[], ttl?: number): void {
    this.cache.set(ConfigCache.CACHE_KEYS.AGGREGATIONS, aggregations, ttl);
    
    for (const aggregation of aggregations) {
      this.cache.set(
        ConfigCache.CACHE_KEYS.AGGREGATION_PREFIX + aggregation.name,
        aggregation,
        ttl
      );
    }
  }

  getAggregations(): AggregationModel[] | null {
    return this.cache.get<AggregationModel[]>(ConfigCache.CACHE_KEYS.AGGREGATIONS);
  }

  getAggregation(name: string): AggregationModel | null {
    return this.cache.get<AggregationModel>(ConfigCache.CACHE_KEYS.AGGREGATION_PREFIX + name);
  }

  setAggregation(aggregation: AggregationModel, ttl?: number): void {
    this.cache.set(
      ConfigCache.CACHE_KEYS.AGGREGATION_PREFIX + aggregation.name,
      aggregation,
      ttl
    );
    
    const aggregations = this.getAggregations();
    if (aggregations) {
      const updatedAggregations = aggregations.filter(a => a.name !== aggregation.name);
      updatedAggregations.push(aggregation);
      this.setAggregations(updatedAggregations, ttl);
    }
  }

  deleteAggregation(name: string): void {
    this.cache.delete(ConfigCache.CACHE_KEYS.AGGREGATION_PREFIX + name);
    
    const aggregations = this.getAggregations();
    if (aggregations) {
      const updatedAggregations = aggregations.filter(a => a.name !== name);
      this.setAggregations(updatedAggregations);
    }
  }

  warmup(
    providers: Provider[],
    models: Model[],
    apiKeys: APIKey[],
    aggregations: AggregationModel[],
    ttl?: number
  ): void {
    this.setProviders(providers, ttl);
    this.setModels(models, ttl);
    this.setAPIKeys(apiKeys, ttl);
    this.setAggregations(aggregations, ttl);
  }

  invalidateAll(): void {
    const keys = this.cache.keys();
    for (const key of keys) {
      if (key.startsWith('config:')) {
        this.cache.delete(key);
      }
    }
  }

  invalidateProvider(providerId: string): void {
    this.cache.delete(ConfigCache.CACHE_KEYS.PROVIDER_PREFIX + providerId);
    
    const models = this.getModels();
    if (models) {
      models
        .filter(m => m.providerId === providerId)
        .forEach(m => this.cache.delete(ConfigCache.CACHE_KEYS.MODEL_PREFIX + m.id));
    }
    
    const apiKeys = this.getAPIKeys();
    if (apiKeys) {
      apiKeys
        .filter(k => k.providerId === providerId)
        .forEach(k => this.cache.delete(ConfigCache.CACHE_KEYS.API_KEY_PREFIX + k.id));
    }
  }

  getStats(): ConfigCacheStats {
    const keys = this.cache.keys().filter(key => key.startsWith('config:'));
    
    const stats: ConfigCacheStats = {
      totalEntries: keys.length,
      providerEntries: keys.filter(key => key.includes(':provider:')).length,
      modelEntries: keys.filter(key => key.includes(':model:')).length,
      apiKeyEntries: keys.filter(key => key.includes(':api_key:')).length,
      aggregationEntries: keys.filter(key => key.includes(':aggregation:')).length
    };

    return stats;
  }
}

export interface ConfigCacheStats {
  totalEntries: number;
  providerEntries: number;
  modelEntries: number;
  apiKeyEntries: number;
  aggregationEntries: number;
}