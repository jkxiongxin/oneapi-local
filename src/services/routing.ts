import { ModelApiKeyPair, RoutingStrategy, Model, APIKey, Provider } from '../types';
import { AggregationModelDB, ModelModel, APIKeyModel, ProviderModel } from '../models';
import { RoutingCache, ConfigCache } from '../utils';
import { RateLimitingService } from './rate-limiting';

export class RoutingService {
  private aggregationModel: AggregationModelDB;
  private modelModel: ModelModel;
  private apiKeyModel: APIKeyModel;
  private providerModel: ProviderModel;
  private routingCache: RoutingCache;
  private configCache: ConfigCache;
  private rateLimitingService: RateLimitingService;

  constructor(
    aggregationModel: AggregationModelDB,
    modelModel: ModelModel,
    apiKeyModel: APIKeyModel,
    providerModel: ProviderModel,
    routingCache: RoutingCache,
    configCache: ConfigCache,
    rateLimitingService: RateLimitingService
  ) {
    this.aggregationModel = aggregationModel;
    this.modelModel = modelModel;
    this.apiKeyModel = apiKeyModel;
    this.providerModel = providerModel;
    this.routingCache = routingCache;
    this.configCache = configCache;
    this.rateLimitingService = rateLimitingService;
  }

  async selectModelApiKeyPair(
    aggregationName: string,
    estimatedTokens: number = 0,
    requestCount: number = 1
  ): Promise<RoutingResult> {
    const aggregation = this.configCache.getAggregation(aggregationName);
    if (!aggregation) {
      const dbAggregation = await this.aggregationModel.findByName(aggregationName);
      if (!dbAggregation) {
        throw new Error(`Aggregation model '${aggregationName}' not found`);
      }
      this.configCache.setAggregation(dbAggregation);
    }

    const finalAggregation = aggregation || await this.aggregationModel.findByName(aggregationName);
    
    if (!finalAggregation?.isActive) {
      throw new Error(`Aggregation model '${aggregationName}' is not active`);
    }

    const availablePairs = await this.getAvailablePairs(
      finalAggregation.id,
      estimatedTokens,
      requestCount
    );

    if (availablePairs.length === 0) {
      throw new Error('No available model-API key pairs that meet rate limit requirements');
    }

    let selectedPair: ModelApiKeyPair;

    switch (finalAggregation.routingStrategy) {
      case 'round_robin':
        selectedPair = await this.selectRoundRobinPair(aggregationName, availablePairs);
        break;
      case 'priority':
        selectedPair = this.selectPriorityPair(availablePairs);
        break;
      default:
        throw new Error(`Unsupported routing strategy: ${finalAggregation.routingStrategy}`);
    }

    const enrichedPair = await this.enrichPairWithDetails(selectedPair);

    this.routingCache.updateLastUsed(aggregationName);

    return {
      pair: selectedPair,
      model: enrichedPair.model,
      apiKey: enrichedPair.apiKey,
      provider: enrichedPair.provider,
      strategy: finalAggregation.routingStrategy,
      selectedAt: new Date()
    };
  }

  async testAvailability(
    modelId: string,
    apiKeyId: string,
    estimatedTokens: number = 0,
    requestCount: number = 1
  ): Promise<AvailabilityResult> {
    const rateLimitCheck = await this.rateLimitingService.checkRateLimit(
      modelId,
      apiKeyId,
      estimatedTokens,
      requestCount
    );

    if (!rateLimitCheck.allowed) {
      return {
        available: false,
        reason: rateLimitCheck.reason || 'Rate limit exceeded',
        details: {
          rateLimitPassed: false,
          failedLimits: rateLimitCheck.limits
        }
      };
    }

    const model = await this.getModelDetails(modelId);
    const apiKey = await this.getAPIKeyDetails(apiKeyId);

    if (!model?.isActive) {
      return {
        available: false,
        reason: 'Model is not active',
        details: { rateLimitPassed: true }
      };
    }

    if (!apiKey?.isActive) {
      return {
        available: false,
        reason: 'API Key is not active',
        details: { rateLimitPassed: true }
      };
    }

    return {
      available: true,
      details: { rateLimitPassed: true }
    };
  }

  async getRoutingStats(aggregationName: string): Promise<RoutingStats> {
    const aggregation = await this.aggregationModel.findByName(aggregationName);
    if (!aggregation) {
      throw new Error(`Aggregation model '${aggregationName}' not found`);
    }

    const routingState = this.routingCache.getRoutingState(aggregationName);
    const availablePairs = await this.getAvailablePairs(aggregation.id, 0, 1);

    return {
      aggregationName,
      strategy: aggregation.routingStrategy,
      totalPairs: aggregation.modelApiKeyPairs.length,
      availablePairs: availablePairs.length,
      currentIndex: routingState?.currentIndex || 0,
      lastUsed: routingState?.lastUsed ? new Date(routingState.lastUsed) : undefined,
      generatedAt: new Date()
    };
  }

  async getAllRoutingStats(): Promise<Record<string, RoutingStats>> {
    const aggregations = await this.aggregationModel.findAll(true);
    const stats: Record<string, RoutingStats> = {};

    for (const aggregation of aggregations) {
      try {
        stats[aggregation.name] = await this.getRoutingStats(aggregation.name);
      } catch (error) {
        console.error(`Failed to get routing stats for ${aggregation.name}:`, error);
      }
    }

    return stats;
  }

  async resetRouting(aggregationName: string): Promise<void> {
    this.routingCache.resetRouting(aggregationName);
  }

  async validateRoutingConfiguration(aggregationName: string): Promise<RoutingValidationResult> {
    const aggregation = await this.aggregationModel.findByName(aggregationName);
    if (!aggregation) {
      return {
        valid: false,
        errors: [`Aggregation model '${aggregationName}' not found`],
        warnings: []
      };
    }

    const errors: string[] = [];
    const warnings: string[] = [];

    if (!aggregation.isActive) {
      errors.push('Aggregation model is not active');
    }

    if (aggregation.modelApiKeyPairs.length === 0) {
      errors.push('No model-API key pairs configured');
    }

    const availablePairs = await this.getAvailablePairs(aggregation.id, 0, 1);
    if (availablePairs.length === 0) {
      errors.push('No available model-API key pairs');
    } else if (availablePairs.length < aggregation.modelApiKeyPairs.length) {
      warnings.push(
        `Only ${availablePairs.length} out of ${aggregation.modelApiKeyPairs.length} pairs are available`
      );
    }

    if (aggregation.routingStrategy === 'priority') {
      const priorities = aggregation.modelApiKeyPairs.map(p => p.priority);
      const uniquePriorities = new Set(priorities);
      if (priorities.length !== uniquePriorities.size) {
        warnings.push('Some pairs have duplicate priorities, which may affect priority routing');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings
    };
  }

  private async getAvailablePairs(
    aggregationId: string,
    estimatedTokens: number,
    requestCount: number
  ): Promise<ModelApiKeyPair[]> {
    const allPairs = await this.aggregationModel.getAvailablePairs(aggregationId, true);
    const availablePairs: ModelApiKeyPair[] = [];

    for (const pair of allPairs) {
      const availability = await this.testAvailability(
        pair.modelId,
        pair.apiKeyId,
        estimatedTokens,
        requestCount
      );

      if (availability.available) {
        availablePairs.push(pair);
      }
    }

    return availablePairs;
  }

  private async selectRoundRobinPair(
    aggregationName: string,
    availablePairs: ModelApiKeyPair[]
  ): Promise<ModelApiKeyPair> {
    const index = this.routingCache.getNextRoundRobinIndex(
      aggregationName,
      availablePairs.length
    );

    return availablePairs[index];
  }

  private selectPriorityPair(availablePairs: ModelApiKeyPair[]): ModelApiKeyPair {
    const sortedPairs = [...availablePairs].sort((a, b) => b.priority - a.priority);
    return sortedPairs[0];
  }

  private async enrichPairWithDetails(pair: ModelApiKeyPair): Promise<EnrichedPair> {
    const [model, apiKey] = await Promise.all([
      this.getModelDetails(pair.modelId),
      this.getAPIKeyDetails(pair.apiKeyId)
    ]);

    if (!model || !apiKey) {
      throw new Error('Failed to retrieve model or API key details');
    }

    const provider = await this.getProviderDetails(model.providerId);
    if (!provider) {
      throw new Error('Failed to retrieve provider details');
    }

    return { model, apiKey, provider };
  }

  private async getModelDetails(modelId: string): Promise<Model | null> {
    const cached = this.configCache.getModel(modelId);
    if (cached) return cached;

    const model = await this.modelModel.findById(modelId);
    if (model) {
      this.configCache.setModel(model);
    }
    return model;
  }

  private async getAPIKeyDetails(apiKeyId: string): Promise<APIKey | null> {
    const cached = this.configCache.getAPIKey(apiKeyId);
    if (cached) return cached;

    const apiKey = await this.apiKeyModel.findById(apiKeyId);
    if (apiKey) {
      this.configCache.setAPIKey(apiKey);
    }
    return apiKey;
  }

  private async getProviderDetails(providerId: string): Promise<Provider | null> {
    const cached = this.configCache.getProvider(providerId);
    if (cached) return cached;

    const provider = await this.providerModel.findById(providerId);
    if (provider) {
      this.configCache.setProvider(provider);
    }
    return provider;
  }
}

export interface RoutingResult {
  pair: ModelApiKeyPair;
  model: Model;
  apiKey: APIKey;
  provider: Provider;
  strategy: RoutingStrategy;
  selectedAt: Date;
}

export interface AvailabilityResult {
  available: boolean;
  reason?: string;
  details: {
    rateLimitPassed: boolean;
    failedLimits?: any[];
  };
}

export interface RoutingStats {
  aggregationName: string;
  strategy: RoutingStrategy;
  totalPairs: number;
  availablePairs: number;
  currentIndex: number;
  lastUsed?: Date;
  generatedAt: Date;
}

export interface RoutingValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

interface EnrichedPair {
  model: Model;
  apiKey: APIKey;
  provider: Provider;
}