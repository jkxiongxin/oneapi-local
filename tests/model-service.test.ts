import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ModelService } from '../src/services/model';
import { ModelModel } from '../src/models';
import { ConfigCache } from '../src/utils';
import { Model, RateLimit, TimeWindow } from '../src/types';

// Mock dependencies
vi.mock('../src/models');
vi.mock('../src/utils');

describe('ModelService', () => {
  let modelService: ModelService;
  let mockModelModel: ModelModel;
  let mockConfigCache: ConfigCache;

  const mockModel: Model = {
    id: 'model-1',
    name: 'gpt-3.5-turbo',
    providerId: 'provider-1',
    contextSize: 4096,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  const mockRateLimit: RateLimit = {
    id: 'rate-limit-1',
    modelId: 'model-1',
    timeWindow: '1min',
    requestLimit: 100,
    tokenLimit: 10000,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  beforeEach(() => {
    mockModelModel = new ModelModel() as any;
    mockConfigCache = new ConfigCache() as any;
    
    modelService = new ModelService(mockModelModel, mockConfigCache, 300000);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('createModel', () => {
    it('应该成功创建模型', async () => {
      const createData = {
        name: 'gpt-3.5-turbo',
        providerId: 'provider-1',
        contextSize: 4096,
        isActive: true
      };

      vi.mocked(mockModelModel.findByName).mockResolvedValue(null);
      vi.mocked(mockModelModel.create).mockResolvedValue(mockModel);
      vi.mocked(mockConfigCache.setModel).mockImplementation(() => {});

      const result = await modelService.createModel(createData);

      expect(result).toEqual(mockModel);
      expect(mockModelModel.findByName).toHaveBeenCalledWith('gpt-3.5-turbo', 'provider-1');
      expect(mockModelModel.create).toHaveBeenCalledWith(createData);
      expect(mockConfigCache.setModel).toHaveBeenCalledWith(mockModel, 300000);
    });

    it('应该拒绝重复名称的模型', async () => {
      const createData = {
        name: 'gpt-3.5-turbo',
        providerId: 'provider-1'
      };

      vi.mocked(mockModelModel.findByName).mockResolvedValue(mockModel);

      await expect(modelService.createModel(createData))
        .rejects.toThrow("Model 'gpt-3.5-turbo' already exists for this provider");

      expect(mockModelModel.findByName).toHaveBeenCalledWith('gpt-3.5-turbo', 'provider-1');
      expect(mockModelModel.create).not.toHaveBeenCalled();
    });

    it('应该使用默认值创建模型', async () => {
      const createData = {
        name: 'claude-3-sonnet',
        providerId: 'provider-2'
      };

      const expectedCreateData = {
        ...createData,
        contextSize: 4096,
        isActive: true
      };

      vi.mocked(mockModelModel.findByName).mockResolvedValue(null);
      vi.mocked(mockModelModel.create).mockResolvedValue(mockModel);
      vi.mocked(mockConfigCache.setModel).mockImplementation(() => {});

      await modelService.createModel(createData);

      expect(mockModelModel.create).toHaveBeenCalledWith(expectedCreateData);
    });
  });

  describe('getModel', () => {
    it('应该从缓存返回模型', async () => {
      vi.mocked(mockConfigCache.getModel).mockReturnValue(mockModel);

      const result = await modelService.getModel('model-1');

      expect(result).toEqual(mockModel);
      expect(mockConfigCache.getModel).toHaveBeenCalledWith('model-1');
      expect(mockModelModel.findById).not.toHaveBeenCalled();
    });

    it('应该从数据库获取并缓存模型', async () => {
      vi.mocked(mockConfigCache.getModel).mockReturnValue(null);
      vi.mocked(mockModelModel.findById).mockResolvedValue(mockModel);
      vi.mocked(mockConfigCache.setModel).mockImplementation(() => {});

      const result = await modelService.getModel('model-1');

      expect(result).toEqual(mockModel);
      expect(mockConfigCache.getModel).toHaveBeenCalledWith('model-1');
      expect(mockModelModel.findById).toHaveBeenCalledWith('model-1');
      expect(mockConfigCache.setModel).toHaveBeenCalledWith(mockModel, 300000);
    });

    it('应该返回 null 当模型不存在', async () => {
      vi.mocked(mockConfigCache.getModel).mockReturnValue(null);
      vi.mocked(mockModelModel.findById).mockResolvedValue(null);

      const result = await modelService.getModel('non-existent');

      expect(result).toBeNull();
      expect(mockConfigCache.setModel).not.toHaveBeenCalled();
    });
  });

  describe('getModelByName', () => {
    it('应该从缓存返回模型', async () => {
      const cachedModels = [mockModel];
      vi.mocked(mockConfigCache.getModels).mockReturnValue(cachedModels);

      const result = await modelService.getModelByName('gpt-3.5-turbo');

      expect(result).toEqual(mockModel);
      expect(mockConfigCache.getModels).toHaveBeenCalled();
      expect(mockModelModel.findByName).not.toHaveBeenCalled();
    });

    it('应该从数据库获取并缓存模型', async () => {
      vi.mocked(mockConfigCache.getModels).mockReturnValue(null);
      vi.mocked(mockModelModel.findByName).mockResolvedValue(mockModel);
      vi.mocked(mockConfigCache.setModel).mockImplementation(() => {});

      const result = await modelService.getModelByName('gpt-3.5-turbo');

      expect(result).toEqual(mockModel);
      expect(mockModelModel.findByName).toHaveBeenCalledWith('gpt-3.5-turbo', undefined);
      expect(mockConfigCache.setModel).toHaveBeenCalledWith(mockModel, 300000);
    });

    it('应该按提供商过滤模型', async () => {
      vi.mocked(mockConfigCache.getModels).mockReturnValue(null);
      vi.mocked(mockModelModel.findByName).mockResolvedValue(mockModel);
      vi.mocked(mockConfigCache.setModel).mockImplementation(() => {});

      await modelService.getModelByName('gpt-3.5-turbo', 'provider-1');

      expect(mockModelModel.findByName).toHaveBeenCalledWith('gpt-3.5-turbo', 'provider-1');
    });
  });

  describe('getModelsByProvider', () => {
    it('应该从缓存返回指定提供商的模型', async () => {
      const cachedModels = [
        { ...mockModel, providerId: 'provider-1' },
        { ...mockModel, id: 'model-2', name: 'gpt-4', providerId: 'provider-1' },
        { ...mockModel, id: 'model-3', name: 'claude-3', providerId: 'provider-2' }
      ];

      vi.mocked(mockConfigCache.getModels).mockReturnValue(cachedModels);

      const result = await modelService.getModelsByProvider('provider-1');

      expect(result).toHaveLength(2);
      expect(result.every(m => m.providerId === 'provider-1')).toBe(true);
      expect(mockModelModel.findByProvider).not.toHaveBeenCalled();
    });

    it('应该从数据库获取指定提供商的模型', async () => {
      const models = [
        { ...mockModel, providerId: 'provider-1' },
        { ...mockModel, id: 'model-2', name: 'gpt-4', providerId: 'provider-1' }
      ];

      vi.mocked(mockConfigCache.getModels).mockReturnValue(null);
      vi.mocked(mockModelModel.findByProvider).mockResolvedValue(models);
      vi.mocked(mockConfigCache.setModel).mockImplementation(() => {});

      const result = await modelService.getModelsByProvider('provider-1');

      expect(result).toEqual(models);
      expect(mockModelModel.findByProvider).toHaveBeenCalledWith('provider-1', true);
      expect(mockConfigCache.setModel).toHaveBeenCalledTimes(2);
    });

    it('应该只返回活跃的模型', async () => {
      const cachedModels = [
        { ...mockModel, isActive: true },
        { ...mockModel, id: 'model-2', name: 'gpt-4', isActive: false }
      ];

      vi.mocked(mockConfigCache.getModels).mockReturnValue(cachedModels);

      const result = await modelService.getModelsByProvider('provider-1', true);

      expect(result).toHaveLength(1);
      expect(result[0].isActive).toBe(true);
    });
  });

  describe('getAllModels', () => {
    it('应该从缓存返回所有模型', async () => {
      const cachedModels = [mockModel];
      vi.mocked(mockConfigCache.getModels).mockReturnValue(cachedModels);

      const result = await modelService.getAllModels();

      expect(result).toEqual(cachedModels);
      expect(mockModelModel.findAll).not.toHaveBeenCalled();
    });

    it('应该从数据库获取所有模型', async () => {
      const models = [mockModel];
      vi.mocked(mockConfigCache.getModels).mockReturnValue(null);
      vi.mocked(mockModelModel.findAll).mockResolvedValue(models);
      vi.mocked(mockConfigCache.setModels).mockImplementation(() => {});

      const result = await modelService.getAllModels();

      expect(result).toEqual(models);
      expect(mockModelModel.findAll).toHaveBeenCalledWith(false);
      expect(mockConfigCache.setModels).toHaveBeenCalledWith(models, 300000);
    });

    it('应该只返回活跃的模型', async () => {
      const cachedModels = [
        { ...mockModel, isActive: true },
        { ...mockModel, id: 'model-2', name: 'gpt-4', isActive: false }
      ];

      vi.mocked(mockConfigCache.getModels).mockReturnValue(cachedModels);

      const result = await modelService.getAllModels(true);

      expect(result).toHaveLength(1);
      expect(result[0].isActive).toBe(true);
    });
  });

  describe('updateModel', () => {
    it('应该成功更新模型', async () => {
      const updateData = {
        name: 'gpt-3.5-turbo-updated',
        contextSize: 8192
      };

      const updatedModel = { ...mockModel, ...updateData };

      vi.mocked(mockModelModel.findById).mockResolvedValue(mockModel);
      vi.mocked(mockModelModel.update).mockResolvedValue(updatedModel);
      vi.mocked(mockConfigCache.setModel).mockImplementation(() => {});

      const result = await modelService.updateModel('model-1', updateData);

      expect(result).toEqual(updatedModel);
      expect(mockModelModel.findById).toHaveBeenCalledWith('model-1');
      expect(mockModelModel.update).toHaveBeenCalledWith('model-1', updateData);
      expect(mockConfigCache.setModel).toHaveBeenCalledWith(updatedModel, 300000);
    });

    it('应该返回 null 当模型不存在', async () => {
      vi.mocked(mockModelModel.findById).mockResolvedValue(null);

      const result = await modelService.updateModel('non-existent', { name: 'Updated' });

      expect(result).toBeNull();
      expect(mockModelModel.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteModel', () => {
    it('应该成功删除模型', async () => {
      vi.mocked(mockModelModel.findById).mockResolvedValue(mockModel);
      vi.mocked(mockModelModel.delete).mockResolvedValue(true);
      vi.mocked(mockConfigCache.deleteModel).mockImplementation(() => {});

      const result = await modelService.deleteModel('model-1');

      expect(result).toBe(true);
      expect(mockModelModel.findById).toHaveBeenCalledWith('model-1');
      expect(mockModelModel.delete).toHaveBeenCalledWith('model-1');
      expect(mockConfigCache.deleteModel).toHaveBeenCalledWith('model-1');
    });

    it('应该返回 false 当模型不存在', async () => {
      vi.mocked(mockModelModel.findById).mockResolvedValue(null);

      const result = await modelService.deleteModel('non-existent');

      expect(result).toBe(false);
      expect(mockModelModel.delete).not.toHaveBeenCalled();
    });
  });

  describe('activateModel / deactivateModel', () => {
    it('应该激活模型', async () => {
      const inactiveModel = { ...mockModel, isActive: false };
      const activeModel = { ...mockModel, isActive: true };

      vi.mocked(mockModelModel.findById).mockResolvedValue(inactiveModel);
      vi.mocked(mockModelModel.update).mockResolvedValue(activeModel);
      vi.mocked(mockConfigCache.setModel).mockImplementation(() => {});

      const result = await modelService.activateModel('model-1');

      expect(result).toEqual(activeModel);
      expect(mockModelModel.update).toHaveBeenCalledWith('model-1', { isActive: true });
    });

    it('应该停用模型', async () => {
      const activeModel = { ...mockModel, isActive: true };
      const inactiveModel = { ...mockModel, isActive: false };

      vi.mocked(mockModelModel.findById).mockResolvedValue(activeModel);
      vi.mocked(mockModelModel.update).mockResolvedValue(inactiveModel);
      vi.mocked(mockConfigCache.setModel).mockImplementation(() => {});

      const result = await modelService.deactivateModel('model-1');

      expect(result).toEqual(inactiveModel);
      expect(mockModelModel.update).toHaveBeenCalledWith('model-1', { isActive: false });
    });
  });

  describe('createRateLimit', () => {
    it('应该成功创建频率限制', async () => {
      const rateLimitData = {
        timeWindow: '1min' as TimeWindow,
        requestLimit: 100,
        tokenLimit: 10000
      };

      vi.mocked(mockModelModel.findById).mockResolvedValue(mockModel);
      vi.mocked(mockModelModel.createRateLimit).mockResolvedValue(mockRateLimit);

      const result = await modelService.createRateLimit('model-1', rateLimitData);

      expect(result).toEqual(mockRateLimit);
      expect(mockModelModel.findById).toHaveBeenCalledWith('model-1');
      expect(mockModelModel.createRateLimit).toHaveBeenCalledWith('model-1', rateLimitData);
    });

    it('应该返回 null 当模型不存在', async () => {
      vi.mocked(mockModelModel.findById).mockResolvedValue(null);

      const result = await modelService.createRateLimit('non-existent', {
        timeWindow: '1min' as TimeWindow
      });

      expect(result).toBeNull();
      expect(mockModelModel.createRateLimit).not.toHaveBeenCalled();
    });
  });

  describe('updateRateLimit', () => {
    it('应该成功更新频率限制', async () => {
      const updateData = {
        requestLimit: 200,
        tokenLimit: 20000
      };

      const updatedRateLimit = { ...mockRateLimit, ...updateData };

      vi.mocked(mockModelModel.findRateLimitById).mockResolvedValue(mockRateLimit);
      vi.mocked(mockModelModel.updateRateLimit).mockResolvedValue(updatedRateLimit);

      const result = await modelService.updateRateLimit('rate-limit-1', updateData);

      expect(result).toEqual(updatedRateLimit);
      expect(mockModelModel.findRateLimitById).toHaveBeenCalledWith('rate-limit-1');
      expect(mockModelModel.updateRateLimit).toHaveBeenCalledWith('rate-limit-1', updateData);
    });

    it('应该返回 null 当频率限制不存在', async () => {
      vi.mocked(mockModelModel.findRateLimitById).mockResolvedValue(null);

      const result = await modelService.updateRateLimit('non-existent', {
        requestLimit: 200
      });

      expect(result).toBeNull();
      expect(mockModelModel.updateRateLimit).not.toHaveBeenCalled();
    });
  });

  describe('deleteRateLimit', () => {
    it('应该成功删除频率限制', async () => {
      vi.mocked(mockModelModel.findRateLimitById).mockResolvedValue(mockRateLimit);
      vi.mocked(mockModelModel.deleteRateLimit).mockResolvedValue(true);

      const result = await modelService.deleteRateLimit('rate-limit-1');

      expect(result).toBe(true);
      expect(mockModelModel.findRateLimitById).toHaveBeenCalledWith('rate-limit-1');
      expect(mockModelModel.deleteRateLimit).toHaveBeenCalledWith('rate-limit-1');
    });

    it('应该返回 false 当频率限制不存在', async () => {
      vi.mocked(mockModelModel.findRateLimitById).mockResolvedValue(null);

      const result = await modelService.deleteRateLimit('non-existent');

      expect(result).toBe(false);
      expect(mockModelModel.deleteRateLimit).not.toHaveBeenCalled();
    });
  });

  describe('getModelRateLimits', () => {
    it('应该返回模型的频率限制', async () => {
      const rateLimits = [mockRateLimit];

      vi.mocked(mockModelModel.findRateLimitsByModel).mockResolvedValue(rateLimits);

      const result = await modelService.getModelRateLimits('model-1');

      expect(result).toEqual(rateLimits);
      expect(mockModelModel.findRateLimitsByModel).toHaveBeenCalledWith('model-1');
    });
  });

  describe('validateModelConfig', () => {
    it('应该验证有效的配置', async () => {
      const config = {
        name: 'gpt-3.5-turbo',
        providerId: 'provider-1',
        contextSize: 4096
      };

      const result = await modelService.validateModelConfig(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('应该拒绝无效的名称', async () => {
      const config = {
        name: '',
        providerId: 'provider-1'
      };

      const result = await modelService.validateModelConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Model name is required');
    });

    it('应该拒绝无效的上下文大小', async () => {
      const config = {
        name: 'gpt-3.5-turbo',
        providerId: 'provider-1',
        contextSize: -1
      };

      const result = await modelService.validateModelConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Context size must be positive');
    });
  });

  describe('validateRateLimitConfig', () => {
    it('应该验证有效的频率限制配置', async () => {
      const config = {
        timeWindow: '1min' as TimeWindow,
        requestLimit: 100,
        tokenLimit: 10000
      };

      const result = await modelService.validateRateLimitConfig(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('应该拒绝无效的时间窗口', async () => {
      const config = {
        timeWindow: 'invalid' as TimeWindow,
        requestLimit: 100
      };

      const result = await modelService.validateRateLimitConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Invalid time window');
    });

    it('应该拒绝无效的限制值', async () => {
      const config = {
        timeWindow: '1min' as TimeWindow,
        requestLimit: -1
      };

      const result = await modelService.validateRateLimitConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Request limit must be positive');
    });
  });

  describe('refreshCache', () => {
    it('应该刷新缓存', async () => {
      vi.mocked(mockConfigCache.clearModels).mockImplementation(() => {});

      await modelService.refreshCache();

      expect(mockConfigCache.clearModels).toHaveBeenCalled();
    });
  });

  describe('getStats', () => {
    it('应该返回模型统计信息', async () => {
      const models = [
        { ...mockModel, contextSize: 4096, isActive: true },
        { ...mockModel, id: 'model-2', name: 'gpt-4', contextSize: 8192, isActive: true },
        { ...mockModel, id: 'model-3', name: 'claude-3', contextSize: 2048, isActive: false }
      ];

      vi.mocked(mockModelModel.findAll).mockResolvedValue(models);

      const result = await modelService.getStats();

      expect(result.total).toBe(3);
      expect(result.active).toBe(2);
      expect(result.inactive).toBe(1);
      expect(result.averageContextSize).toBe(4779); // (4096 + 8192 + 2048) / 3
      expect(result.rateLimits.withLimits).toBe(0);
      expect(result.rateLimits.withoutLimits).toBe(3);
      expect(result.rateLimits.totalLimits).toBe(0);
    });
  });
}); 