import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ProviderService } from '../src/services/provider';
import { ProviderModel } from '../src/models';
import { ConfigCache } from '../src/utils';
import { Provider, ProviderType } from '../src/types';

// Mock dependencies
vi.mock('../src/models');
vi.mock('../src/utils');

describe('ProviderService', () => {
  let providerService: ProviderService;
  let mockProviderModel: ProviderModel;
  let mockConfigCache: ConfigCache;

  const mockProvider: Provider = {
    id: 'provider-1',
    name: 'OpenAI',
    type: 'openai',
    baseUrl: 'https://api.openai.com',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  beforeEach(() => {
    mockProviderModel = new ProviderModel() as any;
    mockConfigCache = new ConfigCache() as any;
    
    providerService = new ProviderService(mockProviderModel, mockConfigCache, 300000);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('createProvider', () => {
    it('应该成功创建提供商', async () => {
      const createData = {
        name: 'OpenAI',
        type: 'openai' as ProviderType,
        baseUrl: 'https://api.openai.com',
        isActive: true
      };

      vi.mocked(mockProviderModel.findByName).mockResolvedValue(null);
      vi.mocked(mockProviderModel.create).mockResolvedValue(mockProvider);
      vi.mocked(mockConfigCache.setProvider).mockImplementation(() => {});

      const result = await providerService.createProvider(createData);

      expect(result).toEqual(mockProvider);
      expect(mockProviderModel.findByName).toHaveBeenCalledWith('OpenAI');
      expect(mockProviderModel.create).toHaveBeenCalledWith(createData);
      expect(mockConfigCache.setProvider).toHaveBeenCalledWith(mockProvider, 300000);
    });

    it('应该拒绝重复名称的提供商', async () => {
      const createData = {
        name: 'OpenAI',
        type: 'openai' as ProviderType
      };

      vi.mocked(mockProviderModel.findByName).mockResolvedValue(mockProvider);

      await expect(providerService.createProvider(createData))
        .rejects.toThrow("Provider with name 'OpenAI' already exists");

      expect(mockProviderModel.findByName).toHaveBeenCalledWith('OpenAI');
      expect(mockProviderModel.create).not.toHaveBeenCalled();
    });

    it('应该使用默认值创建提供商', async () => {
      const createData = {
        name: 'Anthropic',
        type: 'anthropic' as ProviderType
      };

      const expectedCreateData = {
        ...createData,
        isActive: true
      };

      vi.mocked(mockProviderModel.findByName).mockResolvedValue(null);
      vi.mocked(mockProviderModel.create).mockResolvedValue(mockProvider);
      vi.mocked(mockConfigCache.setProvider).mockImplementation(() => {});

      await providerService.createProvider(createData);

      expect(mockProviderModel.create).toHaveBeenCalledWith(expectedCreateData);
    });
  });

  describe('getProvider', () => {
    it('应该从缓存返回提供商', async () => {
      vi.mocked(mockConfigCache.getProvider).mockReturnValue(mockProvider);

      const result = await providerService.getProvider('provider-1');

      expect(result).toEqual(mockProvider);
      expect(mockConfigCache.getProvider).toHaveBeenCalledWith('provider-1');
      expect(mockProviderModel.findById).not.toHaveBeenCalled();
    });

    it('应该从数据库获取并缓存提供商', async () => {
      vi.mocked(mockConfigCache.getProvider).mockReturnValue(null);
      vi.mocked(mockProviderModel.findById).mockResolvedValue(mockProvider);
      vi.mocked(mockConfigCache.setProvider).mockImplementation(() => {});

      const result = await providerService.getProvider('provider-1');

      expect(result).toEqual(mockProvider);
      expect(mockConfigCache.getProvider).toHaveBeenCalledWith('provider-1');
      expect(mockProviderModel.findById).toHaveBeenCalledWith('provider-1');
      expect(mockConfigCache.setProvider).toHaveBeenCalledWith(mockProvider, 300000);
    });

    it('应该返回 null 当提供商不存在', async () => {
      vi.mocked(mockConfigCache.getProvider).mockReturnValue(null);
      vi.mocked(mockProviderModel.findById).mockResolvedValue(null);

      const result = await providerService.getProvider('non-existent');

      expect(result).toBeNull();
      expect(mockConfigCache.setProvider).not.toHaveBeenCalled();
    });
  });

  describe('getProviderByName', () => {
    it('应该从缓存返回提供商', async () => {
      const cachedProviders = [mockProvider];
      vi.mocked(mockConfigCache.getProviders).mockReturnValue(cachedProviders);

      const result = await providerService.getProviderByName('OpenAI');

      expect(result).toEqual(mockProvider);
      expect(mockConfigCache.getProviders).toHaveBeenCalled();
      expect(mockProviderModel.findByName).not.toHaveBeenCalled();
    });

    it('应该从数据库获取并缓存提供商', async () => {
      vi.mocked(mockConfigCache.getProviders).mockReturnValue(null);
      vi.mocked(mockProviderModel.findByName).mockResolvedValue(mockProvider);
      vi.mocked(mockConfigCache.setProvider).mockImplementation(() => {});

      const result = await providerService.getProviderByName('OpenAI');

      expect(result).toEqual(mockProvider);
      expect(mockProviderModel.findByName).toHaveBeenCalledWith('OpenAI');
      expect(mockConfigCache.setProvider).toHaveBeenCalledWith(mockProvider, 300000);
    });
  });

  describe('getProvidersByType', () => {
    it('应该从缓存返回指定类型的提供商', async () => {
      const cachedProviders = [
        { ...mockProvider, type: 'openai' as ProviderType },
        { ...mockProvider, id: 'provider-2', name: 'OpenAI-2', type: 'openai' as ProviderType },
        { ...mockProvider, id: 'provider-3', name: 'Anthropic', type: 'anthropic' as ProviderType }
      ];

      vi.mocked(mockConfigCache.getProviders).mockReturnValue(cachedProviders);

      const result = await providerService.getProvidersByType('openai');

      expect(result).toHaveLength(2);
      expect(result.every(p => p.type === 'openai')).toBe(true);
      expect(mockProviderModel.findByType).not.toHaveBeenCalled();
    });

    it('应该从数据库获取指定类型的提供商', async () => {
      const providers = [
        { ...mockProvider, type: 'openai' as ProviderType },
        { ...mockProvider, id: 'provider-2', name: 'OpenAI-2', type: 'openai' as ProviderType }
      ];

      vi.mocked(mockConfigCache.getProviders).mockReturnValue(null);
      vi.mocked(mockProviderModel.findByType).mockResolvedValue(providers);
      vi.mocked(mockConfigCache.setProvider).mockImplementation(() => {});

      const result = await providerService.getProvidersByType('openai');

      expect(result).toEqual(providers);
      expect(mockProviderModel.findByType).toHaveBeenCalledWith('openai', true);
      expect(mockConfigCache.setProvider).toHaveBeenCalledTimes(2);
    });

    it('应该只返回活跃的提供商', async () => {
      const cachedProviders = [
        { ...mockProvider, isActive: true },
        { ...mockProvider, id: 'provider-2', name: 'OpenAI-2', isActive: false }
      ];

      vi.mocked(mockConfigCache.getProviders).mockReturnValue(cachedProviders);

      const result = await providerService.getProvidersByType('openai', true);

      expect(result).toHaveLength(1);
      expect(result[0].isActive).toBe(true);
    });
  });

  describe('getAllProviders', () => {
    it('应该从缓存返回所有提供商', async () => {
      const cachedProviders = [mockProvider];
      vi.mocked(mockConfigCache.getProviders).mockReturnValue(cachedProviders);

      const result = await providerService.getAllProviders();

      expect(result).toEqual(cachedProviders);
      expect(mockProviderModel.findAll).not.toHaveBeenCalled();
    });

    it('应该从数据库获取所有提供商', async () => {
      const providers = [mockProvider];
      vi.mocked(mockConfigCache.getProviders).mockReturnValue(null);
      vi.mocked(mockProviderModel.findAll).mockResolvedValue(providers);
      vi.mocked(mockConfigCache.setProviders).mockImplementation(() => {});

      const result = await providerService.getAllProviders();

      expect(result).toEqual(providers);
      expect(mockProviderModel.findAll).toHaveBeenCalledWith(false);
      expect(mockConfigCache.setProviders).toHaveBeenCalledWith(providers, 300000);
    });

    it('应该只返回活跃的提供商', async () => {
      const cachedProviders = [
        { ...mockProvider, isActive: true },
        { ...mockProvider, id: 'provider-2', name: 'OpenAI-2', isActive: false }
      ];

      vi.mocked(mockConfigCache.getProviders).mockReturnValue(cachedProviders);

      const result = await providerService.getAllProviders(true);

      expect(result).toHaveLength(1);
      expect(result[0].isActive).toBe(true);
    });
  });

  describe('updateProvider', () => {
    it('应该成功更新提供商', async () => {
      const updateData = {
        name: 'OpenAI Updated',
        baseUrl: 'https://api.openai.com/v2'
      };

      const updatedProvider = { ...mockProvider, ...updateData };

      vi.mocked(mockProviderModel.findById).mockResolvedValue(mockProvider);
      vi.mocked(mockProviderModel.update).mockResolvedValue(updatedProvider);
      vi.mocked(mockConfigCache.setProvider).mockImplementation(() => {});

      const result = await providerService.updateProvider('provider-1', updateData);

      expect(result).toEqual(updatedProvider);
      expect(mockProviderModel.findById).toHaveBeenCalledWith('provider-1');
      expect(mockProviderModel.update).toHaveBeenCalledWith('provider-1', updateData);
      expect(mockConfigCache.setProvider).toHaveBeenCalledWith(updatedProvider, 300000);
    });

    it('应该返回 null 当提供商不存在', async () => {
      vi.mocked(mockProviderModel.findById).mockResolvedValue(null);

      const result = await providerService.updateProvider('non-existent', { name: 'Updated' });

      expect(result).toBeNull();
      expect(mockProviderModel.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteProvider', () => {
    it('应该成功删除提供商', async () => {
      vi.mocked(mockProviderModel.findById).mockResolvedValue(mockProvider);
      vi.mocked(mockProviderModel.delete).mockResolvedValue(true);
      vi.mocked(mockConfigCache.deleteProvider).mockImplementation(() => {});

      const result = await providerService.deleteProvider('provider-1');

      expect(result).toBe(true);
      expect(mockProviderModel.findById).toHaveBeenCalledWith('provider-1');
      expect(mockProviderModel.delete).toHaveBeenCalledWith('provider-1');
      expect(mockConfigCache.deleteProvider).toHaveBeenCalledWith('provider-1');
    });

    it('应该返回 false 当提供商不存在', async () => {
      vi.mocked(mockProviderModel.findById).mockResolvedValue(null);

      const result = await providerService.deleteProvider('non-existent');

      expect(result).toBe(false);
      expect(mockProviderModel.delete).not.toHaveBeenCalled();
    });
  });

  describe('activateProvider / deactivateProvider', () => {
    it('应该激活提供商', async () => {
      const inactiveProvider = { ...mockProvider, isActive: false };
      const activeProvider = { ...mockProvider, isActive: true };

      vi.mocked(mockProviderModel.findById).mockResolvedValue(inactiveProvider);
      vi.mocked(mockProviderModel.update).mockResolvedValue(activeProvider);
      vi.mocked(mockConfigCache.setProvider).mockImplementation(() => {});

      const result = await providerService.activateProvider('provider-1');

      expect(result).toEqual(activeProvider);
      expect(mockProviderModel.update).toHaveBeenCalledWith('provider-1', { isActive: true });
    });

    it('应该停用提供商', async () => {
      const activeProvider = { ...mockProvider, isActive: true };
      const inactiveProvider = { ...mockProvider, isActive: false };

      vi.mocked(mockProviderModel.findById).mockResolvedValue(activeProvider);
      vi.mocked(mockProviderModel.update).mockResolvedValue(inactiveProvider);
      vi.mocked(mockConfigCache.setProvider).mockImplementation(() => {});

      const result = await providerService.deactivateProvider('provider-1');

      expect(result).toEqual(inactiveProvider);
      expect(mockProviderModel.update).toHaveBeenCalledWith('provider-1', { isActive: false });
    });
  });

  describe('validateProviderConfig', () => {
    it('应该验证有效的配置', async () => {
      const config = {
        name: 'OpenAI',
        type: 'openai' as ProviderType,
        baseUrl: 'https://api.openai.com'
      };

      const result = await providerService.validateProviderConfig(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('应该拒绝无效的名称', async () => {
      const config = {
        name: '',
        type: 'openai' as ProviderType
      };

      const result = await providerService.validateProviderConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Provider name is required');
    });

    it('应该拒绝无效的 URL', async () => {
      const config = {
        name: 'OpenAI',
        type: 'openai' as ProviderType,
        baseUrl: 'invalid-url'
      };

      const result = await providerService.validateProviderConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Invalid base URL format');
    });
  });

  describe('testProviderConnection', () => {
    it('应该测试提供商连接', async () => {
      vi.mocked(mockProviderModel.findById).mockResolvedValue(mockProvider);

      const result = await providerService.testProviderConnection('provider-1');

      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('responseTime');
      expect(mockProviderModel.findById).toHaveBeenCalledWith('provider-1');
    });

    it('应该返回错误当提供商不存在', async () => {
      vi.mocked(mockProviderModel.findById).mockResolvedValue(null);

      const result = await providerService.testProviderConnection('non-existent');

      expect(result.success).toBe(false);
      expect(result.error).toBe('Provider not found');
    });
  });

  describe('refreshCache', () => {
    it('应该刷新缓存', async () => {
      vi.mocked(mockConfigCache.clearProviders).mockImplementation(() => {});

      await providerService.refreshCache();

      expect(mockConfigCache.clearProviders).toHaveBeenCalled();
    });
  });

  describe('getStats', () => {
    it('应该返回提供商统计信息', async () => {
      const providers = [
        { ...mockProvider, type: 'openai' as ProviderType, isActive: true },
        { ...mockProvider, id: 'provider-2', name: 'Anthropic', type: 'anthropic' as ProviderType, isActive: true },
        { ...mockProvider, id: 'provider-3', name: 'Gemini', type: 'gemini' as ProviderType, isActive: false }
      ];

      vi.mocked(mockProviderModel.findAll).mockResolvedValue(providers);

      const result = await providerService.getStats();

      expect(result.total).toBe(3);
      expect(result.active).toBe(2);
      expect(result.inactive).toBe(1);
      expect(result.byType.openai).toBe(1);
      expect(result.byType.anthropic).toBe(1);
      expect(result.byType.gemini).toBe(1);
    });
  });
}); 