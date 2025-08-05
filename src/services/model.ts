import { Model, RateLimit, TimeWindow } from '../types';
import { ModelModel } from '../models';
import { ConfigCache } from '../utils';

export class ModelService {
  private modelModel: ModelModel;
  private configCache: ConfigCache;
  private cacheTtl: number;

  constructor(modelModel: ModelModel, configCache: ConfigCache, cacheTtl: number = 300000) {
    this.modelModel = modelModel;
    this.configCache = configCache;
    this.cacheTtl = cacheTtl;
  }

  async createModel(data: {
    name: string;
    providerId: string;
    contextSize?: number;
    isActive?: boolean;
  }): Promise<Model> {
    const existing = await this.modelModel.findByName(data.name, data.providerId);
    if (existing) {
      throw new Error(`Model '${data.name}' already exists for this provider`);
    }

    const model = await this.modelModel.create({
      name: data.name,
      providerId: data.providerId,
      contextSize: data.contextSize ?? 4096,
      isActive: data.isActive ?? true
    });

    this.configCache.setModel(model, this.cacheTtl);
    
    return model;
  }

  async getModel(id: string): Promise<Model | null> {
    const cached = this.configCache.getModel(id);
    if (cached) {
      return cached;
    }

    const model = await this.modelModel.findById(id);
    if (model) {
      this.configCache.setModel(model, this.cacheTtl);
    }

    return model;
  }

  async getModelByName(name: string, providerId?: string): Promise<Model | null> {
    const cachedModels = this.configCache.getModels();
    if (cachedModels) {
      const model = cachedModels.find(m => 
        m.name === name && (!providerId || m.providerId === providerId)
      );
      if (model) return model;
    }

    const model = await this.modelModel.findByName(name, providerId);
    if (model) {
      this.configCache.setModel(model, this.cacheTtl);
    }

    return model;
  }

  async getModelsByProvider(providerId: string, activeOnly: boolean = true): Promise<Model[]> {
    const cachedModels = this.configCache.getModels();
    if (cachedModels) {
      return cachedModels.filter(m => 
        m.providerId === providerId && (!activeOnly || m.isActive)
      );
    }

    const models = await this.modelModel.findByProvider(providerId, activeOnly);
    
    for (const model of models) {
      this.configCache.setModel(model, this.cacheTtl);
    }

    return models;
  }

  async getAllModels(activeOnly: boolean = false): Promise<Model[]> {
    const cached = this.configCache.getModels();
    if (cached) {
      return activeOnly ? cached.filter(m => m.isActive) : cached;
    }

    const models = await this.modelModel.findAll(activeOnly);
    this.configCache.setModels(models, this.cacheTtl);

    return models;
  }

  async updateModel(
    id: string,
    data: {
      name?: string;
      providerId?: string;
      contextSize?: number;
      isActive?: boolean;
    }
  ): Promise<Model | null> {
    if (data.name && data.providerId) {
      const existing = await this.modelModel.findByName(data.name, data.providerId);
      if (existing && existing.id !== id) {
        throw new Error(`Model '${data.name}' already exists for this provider`);
      }
    }

    const model = await this.modelModel.update(id, data);
    if (!model) {
      return null;
    }

    this.configCache.setModel(model, this.cacheTtl);

    return model;
  }

  async deleteModel(id: string): Promise<boolean> {
    const model = await this.getModel(id);
    if (!model) {
      throw new Error('Model not found');
    }

    const success = await this.modelModel.delete(id);
    if (success) {
      this.configCache.deleteModel(id);
    }

    return success;
  }

  async activateModel(id: string): Promise<Model | null> {
    return this.updateModel(id, { isActive: true });
  }

  async deactivateModel(id: string): Promise<Model | null> {
    return this.updateModel(id, { isActive: false });
  }

  async createRateLimit(
    modelId: string,
    data: {
      timeWindow: TimeWindow;
      requestLimit?: number;
      tokenLimit?: number;
    }
  ): Promise<RateLimit> {
    if (!data.requestLimit && !data.tokenLimit) {
      throw new Error('At least one of requestLimit or tokenLimit must be specified');
    }

    const rateLimit = await this.modelModel.createRateLimit(modelId, data);
    
    const model = await this.getModel(modelId);
    if (model) {
      model.rateLimits.push(rateLimit);
      this.configCache.setModel(model, this.cacheTtl);
    }

    return rateLimit;
  }

  async updateRateLimit(
    rateLimitId: string,
    data: {
      timeWindow?: TimeWindow;
      requestLimit?: number;
      tokenLimit?: number;
    }
  ): Promise<RateLimit | null> {
    const rateLimit = await this.modelModel.updateRateLimit(rateLimitId, data);
    
    if (rateLimit) {
      const model = await this.getModel(rateLimit.modelId);
      if (model) {
        const index = model.rateLimits.findIndex(rl => rl.id === rateLimitId);
        if (index !== -1) {
          model.rateLimits[index] = rateLimit;
          this.configCache.setModel(model, this.cacheTtl);
        }
      }
    }

    return rateLimit;
  }

  async deleteRateLimit(rateLimitId: string): Promise<boolean> {
    const success = await this.modelModel.deleteRateLimit(rateLimitId);
    
    if (success) {
      const models = await this.getAllModels();
      for (const model of models) {
        const index = model.rateLimits.findIndex(rl => rl.id === rateLimitId);
        if (index !== -1) {
          model.rateLimits.splice(index, 1);
          this.configCache.setModel(model, this.cacheTtl);
          break;
        }
      }
    }

    return success;
  }

  async getModelRateLimits(modelId: string): Promise<RateLimit[]> {
    const model = await this.getModel(modelId);
    return model?.rateLimits || [];
  }

  async validateModelConfig(data: {
    name: string;
    providerId: string;
    contextSize?: number;
  }): Promise<ValidationResult> {
    const errors: string[] = [];

    if (!data.name || data.name.trim().length === 0) {
      errors.push('Model name is required');
    }

    if (!data.providerId || data.providerId.trim().length === 0) {
      errors.push('Provider ID is required');
    }

    if (data.contextSize !== undefined && (data.contextSize <= 0 || data.contextSize > 2000000)) {
      errors.push('Context size must be between 1 and 2,000,000');
    }

    const existing = await this.modelModel.findByName(data.name, data.providerId);
    if (existing) {
      errors.push(`Model '${data.name}' already exists for this provider`);
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  async validateRateLimitConfig(data: {
    timeWindow: TimeWindow;
    requestLimit?: number;
    tokenLimit?: number;
  }): Promise<ValidationResult> {
    const errors: string[] = [];

    if (!data.timeWindow) {
      errors.push('Time window is required');
    } else if (!['1min', '1hour', '1day', '1month'].includes(data.timeWindow)) {
      errors.push('Invalid time window');
    }

    if (!data.requestLimit && !data.tokenLimit) {
      errors.push('At least one of requestLimit or tokenLimit must be specified');
    }

    if (data.requestLimit !== undefined && data.requestLimit <= 0) {
      errors.push('Request limit must be greater than 0');
    }

    if (data.tokenLimit !== undefined && data.tokenLimit <= 0) {
      errors.push('Token limit must be greater than 0');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  async refreshCache(): Promise<void> {
    const models = await this.modelModel.findAll();
    this.configCache.setModels(models, this.cacheTtl);
  }

  async getStats(): Promise<ModelStats> {
    const allModels = await this.getAllModels();
    const activeModels = allModels.filter(m => m.isActive);

    const rateLimitStats = {
      withLimits: 0,
      withoutLimits: 0,
      totalLimits: 0
    };

    let totalContextSize = 0;
    
    for (const model of allModels) {
      totalContextSize += model.contextSize;
      
      if (model.rateLimits.length > 0) {
        rateLimitStats.withLimits++;
        rateLimitStats.totalLimits += model.rateLimits.length;
      } else {
        rateLimitStats.withoutLimits++;
      }
    }

    return {
      total: allModels.length,
      active: activeModels.length,
      inactive: allModels.length - activeModels.length,
      averageContextSize: allModels.length > 0 ? Math.round(totalContextSize / allModels.length) : 0,
      rateLimits: rateLimitStats
    };
  }
}

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface ModelStats {
  total: number;
  active: number;
  inactive: number;
  averageContextSize: number;
  rateLimits: {
    withLimits: number;
    withoutLimits: number;
    totalLimits: number;
  };
}