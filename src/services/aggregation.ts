import { AggregationModel, ModelApiKeyPair, RoutingStrategy } from '../types';
import { AggregationModelDB } from '../models';
import { ConfigCache } from '../utils';

export class AggregationService {
  private aggregationModel: AggregationModelDB;
  private configCache: ConfigCache;
  private cacheTtl: number;

  constructor(aggregationModel: AggregationModelDB, configCache: ConfigCache, cacheTtl: number = 300000) {
    this.aggregationModel = aggregationModel;
    this.configCache = configCache;
    this.cacheTtl = cacheTtl;
  }

  async createAggregation(data: {
    name: string;
    routingStrategy?: RoutingStrategy;
    isActive?: boolean;
  }): Promise<AggregationModel> {
    const existing = await this.aggregationModel.findByName(data.name);
    if (existing) {
      throw new Error(`Aggregation model with name '${data.name}' already exists`);
    }

    const aggregation = await this.aggregationModel.create({
      name: data.name,
      routingStrategy: data.routingStrategy ?? 'round_robin',
      isActive: data.isActive ?? true
    });

    this.configCache.setAggregation(aggregation, this.cacheTtl);
    
    return aggregation;
  }

  async getAggregation(name: string): Promise<AggregationModel | null> {
    const cached = this.configCache.getAggregation(name);
    if (cached) {
      return cached;
    }

    const aggregation = await this.aggregationModel.findByName(name);
    if (aggregation) {
      this.configCache.setAggregation(aggregation, this.cacheTtl);
    }

    return aggregation;
  }

  async getAggregationById(id: string): Promise<AggregationModel | null> {
    const cachedAggregations = this.configCache.getAggregations();
    if (cachedAggregations) {
      const aggregation = cachedAggregations.find(a => a.id === id);
      if (aggregation) return aggregation;
    }

    const aggregation = await this.aggregationModel.findById(id);
    if (aggregation) {
      this.configCache.setAggregation(aggregation, this.cacheTtl);
    }

    return aggregation;
  }

  async getAllAggregations(activeOnly: boolean = false): Promise<AggregationModel[]> {
    const cached = this.configCache.getAggregations();
    if (cached) {
      return activeOnly ? cached.filter(a => a.isActive) : cached;
    }

    const aggregations = await this.aggregationModel.findAll(activeOnly);
    this.configCache.setAggregations(aggregations, this.cacheTtl);

    return aggregations;
  }

  async updateAggregation(
    name: string,
    data: {
      name?: string;
      routingStrategy?: RoutingStrategy;
      isActive?: boolean;
    }
  ): Promise<AggregationModel | null> {
    const current = await this.getAggregation(name);
    if (!current) {
      throw new Error('Aggregation model not found');
    }

    if (data.name && data.name !== name) {
      const existing = await this.aggregationModel.findByName(data.name);
      if (existing) {
        throw new Error(`Aggregation model with name '${data.name}' already exists`);
      }
    }

    const aggregation = await this.aggregationModel.update(current.id, data);
    if (!aggregation) {
      return null;
    }

    if (data.name && data.name !== name) {
      this.configCache.deleteAggregation(name);
    }
    
    this.configCache.setAggregation(aggregation, this.cacheTtl);
    return aggregation;
  }

  async deleteAggregation(name: string): Promise<boolean> {
    const aggregation = await this.getAggregation(name);
    if (!aggregation) {
      throw new Error('Aggregation model not found');
    }

    const success = await this.aggregationModel.delete(aggregation.id);
    if (success) {
      this.configCache.deleteAggregation(name);
    }

    return success;
  }

  async activateAggregation(name: string): Promise<AggregationModel | null> {
    return this.updateAggregation(name, { isActive: true });
  }

  async deactivateAggregation(name: string): Promise<AggregationModel | null> {
    return this.updateAggregation(name, { isActive: false });
  }

  async addModelApiKeyPair(
    aggregationName: string,
    modelId: string,
    apiKeyId: string,
    priority?: number
  ): Promise<ModelApiKeyPair> {
    const aggregation = await this.getAggregation(aggregationName);
    if (!aggregation) {
      throw new Error('Aggregation model not found');
    }

    const existing = aggregation.modelApiKeyPairs.find(
      p => p.modelId === modelId && p.apiKeyId === apiKeyId
    );
    if (existing) {
      throw new Error('This model-API key pair already exists in the aggregation');
    }

    const pair = await this.aggregationModel.addModelApiKeyPair(
      aggregation.id,
      modelId,
      apiKeyId,
      priority ?? 0
    );

    const updatedAggregation = await this.getAggregationById(aggregation.id);
    if (updatedAggregation) {
      this.configCache.setAggregation(updatedAggregation, this.cacheTtl);
    }

    return pair;
  }

  async updateModelApiKeyPair(
    pairId: string,
    data: {
      priority?: number;
      isActive?: boolean;
    }
  ): Promise<ModelApiKeyPair | null> {
    const pair = await this.aggregationModel.updateModelApiKeyPair(pairId, data);
    
    if (pair) {
      const aggregation = await this.getAggregationById(pair.aggregationId);
      if (aggregation) {
        this.configCache.setAggregation(aggregation, this.cacheTtl);
      }
    }

    return pair;
  }

  async removeModelApiKeyPair(pairId: string): Promise<boolean> {
    const aggregations = await this.getAllAggregations();
    let targetAggregation: AggregationModel | null = null;

    for (const aggregation of aggregations) {
      if (aggregation.modelApiKeyPairs.some(p => p.id === pairId)) {
        targetAggregation = aggregation;
        break;
      }
    }

    const success = await this.aggregationModel.removeModelApiKeyPair(pairId);
    
    if (success && targetAggregation) {
      const updatedAggregation = await this.getAggregationById(targetAggregation.id);
      if (updatedAggregation) {
        this.configCache.setAggregation(updatedAggregation, this.cacheTtl);
      }
    }

    return success;
  }

  async getAvailablePairs(
    aggregationName: string,
    activeOnly: boolean = true
  ): Promise<ModelApiKeyPair[]> {
    const aggregation = await this.getAggregation(aggregationName);
    if (!aggregation) {
      throw new Error('Aggregation model not found');
    }

    return this.aggregationModel.getAvailablePairs(aggregation.id, activeOnly);
  }

  async validateAggregationConfig(data: {
    name: string;
    routingStrategy?: RoutingStrategy;
  }): Promise<ValidationResult> {
    const errors: string[] = [];

    if (!data.name || data.name.trim().length === 0) {
      errors.push('Aggregation model name is required');
    }

    if (data.routingStrategy && !['round_robin', 'priority'].includes(data.routingStrategy)) {
      errors.push('Invalid routing strategy');
    }

    const existing = await this.aggregationModel.findByName(data.name);
    if (existing) {
      errors.push(`Aggregation model with name '${data.name}' already exists`);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  async validateModelApiKeyPair(
    modelId: string,
    apiKeyId: string
  ): Promise<PairValidationResult> {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!modelId || modelId.trim().length === 0) {
      errors.push('Model ID is required');
    }

    if (!apiKeyId || apiKeyId.trim().length === 0) {
      errors.push('API Key ID is required');
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }

  async getAggregationHealth(name: string): Promise<AggregationHealthStatus> {
    const aggregation = await this.getAggregation(name);
    if (!aggregation) {
      throw new Error('Aggregation model not found');
    }

    const availablePairs = await this.getAvailablePairs(name, true);
    
    return {
      name: aggregation.name,
      isActive: aggregation.isActive,
      totalPairs: aggregation.modelApiKeyPairs.length,
      availablePairs: availablePairs.length,
      routingStrategy: aggregation.routingStrategy,
      status: this.determineHealthStatus(aggregation, availablePairs),
      lastChecked: new Date()
    };
  }

  async refreshCache(): Promise<void> {
    const aggregations = await this.aggregationModel.findAll();
    this.configCache.setAggregations(aggregations, this.cacheTtl);
  }

  async getStats(): Promise<AggregationStats> {
    const allAggregations = await this.getAllAggregations();
    const activeAggregations = allAggregations.filter(a => a.isActive);

    let totalPairs = 0;
    let activePairs = 0;
    const routingStats: Record<RoutingStrategy, number> = {
      round_robin: 0,
      priority: 0
    };

    for (const aggregation of allAggregations) {
      totalPairs += aggregation.modelApiKeyPairs.length;
      activePairs += aggregation.modelApiKeyPairs.filter(p => p.isActive).length;
      routingStats[aggregation.routingStrategy]++;
    }

    return {
      total: allAggregations.length,
      active: activeAggregations.length,
      inactive: allAggregations.length - activeAggregations.length,
      totalPairs,
      activePairs,
      inactivePairs: totalPairs - activePairs,
      byRoutingStrategy: routingStats
    };
  }

  private determineHealthStatus(
    aggregation: AggregationModel,
    availablePairs: ModelApiKeyPair[]
  ): 'healthy' | 'degraded' | 'unhealthy' {
    if (!aggregation.isActive) {
      return 'unhealthy';
    }

    if (availablePairs.length === 0) {
      return 'unhealthy';
    }

    if (availablePairs.length < aggregation.modelApiKeyPairs.length / 2) {
      return 'degraded';
    }

    return 'healthy';
  }
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface PairValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export interface AggregationHealthStatus {
  name: string;
  isActive: boolean;
  totalPairs: number;
  availablePairs: number;
  routingStrategy: RoutingStrategy;
  status: 'healthy' | 'degraded' | 'unhealthy';
  lastChecked: Date;
}

export interface AggregationStats {
  total: number;
  active: number;
  inactive: number;
  totalPairs: number;
  activePairs: number;
  inactivePairs: number;
  byRoutingStrategy: Record<RoutingStrategy, number>;
}