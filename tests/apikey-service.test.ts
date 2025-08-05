import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { APIKeyService } from '../src/services/apikey';
import { APIKeyModel } from '../src/models';
import { ConfigCache } from '../src/utils';
import { APIKey } from '../src/types';

// Mock dependencies
vi.mock('../src/models');
vi.mock('../src/utils');

describe('APIKeyService', () => {
  let apiKeyService: APIKeyService;
  let mockAPIKeyModel: APIKeyModel;
  let mockConfigCache: ConfigCache;

  const mockAPIKey: APIKey = {
    id: 'apikey-1',
    name: 'OpenAI Key 1',
    keyHash: 'sk-test123',
    providerId: 'provider-1',
    isActive: true,
    lastUsed: new Date(),
    createdAt: new Date(),
    updatedAt: new Date()
  };

  beforeEach(() => {
    mockAPIKeyModel = new APIKeyModel() as any;
    mockConfigCache = new ConfigCache() as any;
    
    apiKeyService = new APIKeyService(mockAPIKeyModel, mockConfigCache, 300000);
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('createAPIKey', () => {
    it('应该成功创建 API Key', async () => {
      const createData = {
        name: 'OpenAI Key 1',
        key: 'sk-test123',
        providerId: 'provider-1',
        isActive: true
      };

      vi.mocked(mockAPIKeyModel.findByName).mockResolvedValue(null);
      vi.mocked(mockAPIKeyModel.create).mockResolvedValue(mockAPIKey);
      vi.mocked(mockConfigCache.setAPIKey).mockImplementation(() => {});

      const result = await apiKeyService.createAPIKey(createData);

      expect(result).toEqual(mockAPIKey);
      expect(mockAPIKeyModel.findByName).toHaveBeenCalledWith('OpenAI Key 1', 'provider-1');
      expect(mockAPIKeyModel.create).toHaveBeenCalledWith(createData);
      expect(mockConfigCache.setAPIKey).toHaveBeenCalledWith(mockAPIKey, 300000);
    });

    it('应该拒绝重复名称的 API Key', async () => {
      const createData = {
        name: 'OpenAI Key 1',
        key: 'sk-test123',
        providerId: 'provider-1'
      };

      vi.mocked(mockAPIKeyModel.findByName).mockResolvedValue(mockAPIKey);

      await expect(apiKeyService.createAPIKey(createData))
        .rejects.toThrow("API Key with name 'OpenAI Key 1' already exists for this provider");

      expect(mockAPIKeyModel.findByName).toHaveBeenCalledWith('OpenAI Key 1', 'provider-1');
      expect(mockAPIKeyModel.create).not.toHaveBeenCalled();
    });

    it('应该使用默认值创建 API Key', async () => {
      const createData = {
        name: 'Anthropic Key 1',
        key: 'sk-ant-test123',
        providerId: 'provider-2'
      };

      const expectedCreateData = {
        ...createData,
        isActive: true
      };

      vi.mocked(mockAPIKeyModel.findByName).mockResolvedValue(null);
      vi.mocked(mockAPIKeyModel.create).mockResolvedValue(mockAPIKey);
      vi.mocked(mockConfigCache.setAPIKey).mockImplementation(() => {});

      await apiKeyService.createAPIKey(createData);

      expect(mockAPIKeyModel.create).toHaveBeenCalledWith(expectedCreateData);
    });
  });

  describe('getAPIKey', () => {
    it('应该从缓存返回 API Key', async () => {
      vi.mocked(mockConfigCache.getAPIKey).mockReturnValue(mockAPIKey);

      const result = await apiKeyService.getAPIKey('apikey-1');

      expect(result).toEqual(mockAPIKey);
      expect(mockConfigCache.getAPIKey).toHaveBeenCalledWith('apikey-1');
      expect(mockAPIKeyModel.findById).not.toHaveBeenCalled();
    });

    it('应该从数据库获取并缓存 API Key', async () => {
      vi.mocked(mockConfigCache.getAPIKey).mockReturnValue(null);
      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(mockAPIKey);
      vi.mocked(mockConfigCache.setAPIKey).mockImplementation(() => {});

      const result = await apiKeyService.getAPIKey('apikey-1');

      expect(result).toEqual(mockAPIKey);
      expect(mockConfigCache.getAPIKey).toHaveBeenCalledWith('apikey-1');
      expect(mockAPIKeyModel.findById).toHaveBeenCalledWith('apikey-1');
      expect(mockConfigCache.setAPIKey).toHaveBeenCalledWith(mockAPIKey, 300000);
    });

    it('应该返回 null 当 API Key 不存在', async () => {
      vi.mocked(mockConfigCache.getAPIKey).mockReturnValue(null);
      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(null);

      const result = await apiKeyService.getAPIKey('non-existent');

      expect(result).toBeNull();
      expect(mockConfigCache.setAPIKey).not.toHaveBeenCalled();
    });
  });

  describe('getAPIKeyByName', () => {
    it('应该从缓存返回 API Key', async () => {
      const cachedAPIKeys = [mockAPIKey];
      vi.mocked(mockConfigCache.getAPIKeys).mockReturnValue(cachedAPIKeys);

      const result = await apiKeyService.getAPIKeyByName('OpenAI Key 1');

      expect(result).toEqual(mockAPIKey);
      expect(mockConfigCache.getAPIKeys).toHaveBeenCalled();
      expect(mockAPIKeyModel.findByName).not.toHaveBeenCalled();
    });

    it('应该从数据库获取并缓存 API Key', async () => {
      vi.mocked(mockConfigCache.getAPIKeys).mockReturnValue(null);
      vi.mocked(mockAPIKeyModel.findByName).mockResolvedValue(mockAPIKey);
      vi.mocked(mockConfigCache.setAPIKey).mockImplementation(() => {});

      const result = await apiKeyService.getAPIKeyByName('OpenAI Key 1');

      expect(result).toEqual(mockAPIKey);
      expect(mockAPIKeyModel.findByName).toHaveBeenCalledWith('OpenAI Key 1', undefined);
      expect(mockConfigCache.setAPIKey).toHaveBeenCalledWith(mockAPIKey, 300000);
    });

    it('应该按提供商过滤 API Key', async () => {
      vi.mocked(mockConfigCache.getAPIKeys).mockReturnValue(null);
      vi.mocked(mockAPIKeyModel.findByName).mockResolvedValue(mockAPIKey);
      vi.mocked(mockConfigCache.setAPIKey).mockImplementation(() => {});

      await apiKeyService.getAPIKeyByName('OpenAI Key 1', 'provider-1');

      expect(mockAPIKeyModel.findByName).toHaveBeenCalledWith('OpenAI Key 1', 'provider-1');
    });
  });

  describe('getAPIKeysByProvider', () => {
    it('应该从缓存返回指定提供商的 API Keys', async () => {
      const cachedAPIKeys = [
        { ...mockAPIKey, providerId: 'provider-1' },
        { ...mockAPIKey, id: 'apikey-2', name: 'OpenAI Key 2', providerId: 'provider-1' },
        { ...mockAPIKey, id: 'apikey-3', name: 'Anthropic Key 1', providerId: 'provider-2' }
      ];

      vi.mocked(mockConfigCache.getAPIKeys).mockReturnValue(cachedAPIKeys);

      const result = await apiKeyService.getAPIKeysByProvider('provider-1');

      expect(result).toHaveLength(2);
      expect(result.every(k => k.providerId === 'provider-1')).toBe(true);
      expect(mockAPIKeyModel.findByProvider).not.toHaveBeenCalled();
    });

    it('应该从数据库获取指定提供商的 API Keys', async () => {
      const apiKeys = [
        { ...mockAPIKey, providerId: 'provider-1' },
        { ...mockAPIKey, id: 'apikey-2', name: 'OpenAI Key 2', providerId: 'provider-1' }
      ];

      vi.mocked(mockConfigCache.getAPIKeys).mockReturnValue(null);
      vi.mocked(mockAPIKeyModel.findByProvider).mockResolvedValue(apiKeys);
      vi.mocked(mockConfigCache.setAPIKey).mockImplementation(() => {});

      const result = await apiKeyService.getAPIKeysByProvider('provider-1');

      expect(result).toEqual(apiKeys);
      expect(mockAPIKeyModel.findByProvider).toHaveBeenCalledWith('provider-1', true);
      expect(mockConfigCache.setAPIKey).toHaveBeenCalledTimes(2);
    });

    it('应该只返回活跃的 API Keys', async () => {
      const cachedAPIKeys = [
        { ...mockAPIKey, isActive: true },
        { ...mockAPIKey, id: 'apikey-2', name: 'OpenAI Key 2', isActive: false }
      ];

      vi.mocked(mockConfigCache.getAPIKeys).mockReturnValue(cachedAPIKeys);

      const result = await apiKeyService.getAPIKeysByProvider('provider-1', true);

      expect(result).toHaveLength(1);
      expect(result[0].isActive).toBe(true);
    });
  });

  describe('getAllAPIKeys', () => {
    it('应该从缓存返回所有 API Keys', async () => {
      const cachedAPIKeys = [mockAPIKey];
      vi.mocked(mockConfigCache.getAPIKeys).mockReturnValue(cachedAPIKeys);

      const result = await apiKeyService.getAllAPIKeys();

      expect(result).toEqual(cachedAPIKeys);
      expect(mockAPIKeyModel.findAll).not.toHaveBeenCalled();
    });

    it('应该从数据库获取所有 API Keys', async () => {
      const apiKeys = [mockAPIKey];
      vi.mocked(mockConfigCache.getAPIKeys).mockReturnValue(null);
      vi.mocked(mockAPIKeyModel.findAll).mockResolvedValue(apiKeys);
      vi.mocked(mockConfigCache.setAPIKeys).mockImplementation(() => {});

      const result = await apiKeyService.getAllAPIKeys();

      expect(result).toEqual(apiKeys);
      expect(mockAPIKeyModel.findAll).toHaveBeenCalledWith(false);
      expect(mockConfigCache.setAPIKeys).toHaveBeenCalledWith(apiKeys, 300000);
    });

    it('应该只返回活跃的 API Keys', async () => {
      const cachedAPIKeys = [
        { ...mockAPIKey, isActive: true },
        { ...mockAPIKey, id: 'apikey-2', name: 'OpenAI Key 2', isActive: false }
      ];

      vi.mocked(mockConfigCache.getAPIKeys).mockReturnValue(cachedAPIKeys);

      const result = await apiKeyService.getAllAPIKeys(true);

      expect(result).toHaveLength(1);
      expect(result[0].isActive).toBe(true);
    });
  });

  describe('updateAPIKey', () => {
    it('应该成功更新 API Key', async () => {
      const updateData = {
        name: 'OpenAI Key Updated',
        key: 'sk-test456'
      };

      const updatedAPIKey = { ...mockAPIKey, ...updateData };

      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(mockAPIKey);
      vi.mocked(mockAPIKeyModel.update).mockResolvedValue(updatedAPIKey);
      vi.mocked(mockConfigCache.setAPIKey).mockImplementation(() => {});

      const result = await apiKeyService.updateAPIKey('apikey-1', updateData);

      expect(result).toEqual(updatedAPIKey);
      expect(mockAPIKeyModel.findById).toHaveBeenCalledWith('apikey-1');
      expect(mockAPIKeyModel.update).toHaveBeenCalledWith('apikey-1', updateData);
      expect(mockConfigCache.setAPIKey).toHaveBeenCalledWith(updatedAPIKey, 300000);
    });

    it('应该返回 null 当 API Key 不存在', async () => {
      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(null);

      const result = await apiKeyService.updateAPIKey('non-existent', { name: 'Updated' });

      expect(result).toBeNull();
      expect(mockAPIKeyModel.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteAPIKey', () => {
    it('应该成功删除 API Key', async () => {
      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(mockAPIKey);
      vi.mocked(mockAPIKeyModel.delete).mockResolvedValue(true);
      vi.mocked(mockConfigCache.deleteAPIKey).mockImplementation(() => {});

      const result = await apiKeyService.deleteAPIKey('apikey-1');

      expect(result).toBe(true);
      expect(mockAPIKeyModel.findById).toHaveBeenCalledWith('apikey-1');
      expect(mockAPIKeyModel.delete).toHaveBeenCalledWith('apikey-1');
      expect(mockConfigCache.deleteAPIKey).toHaveBeenCalledWith('apikey-1');
    });

    it('应该返回 false 当 API Key 不存在', async () => {
      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(null);

      const result = await apiKeyService.deleteAPIKey('non-existent');

      expect(result).toBe(false);
      expect(mockAPIKeyModel.delete).not.toHaveBeenCalled();
    });
  });

  describe('activateAPIKey / deactivateAPIKey', () => {
    it('应该激活 API Key', async () => {
      const inactiveAPIKey = { ...mockAPIKey, isActive: false };
      const activeAPIKey = { ...mockAPIKey, isActive: true };

      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(inactiveAPIKey);
      vi.mocked(mockAPIKeyModel.update).mockResolvedValue(activeAPIKey);
      vi.mocked(mockConfigCache.setAPIKey).mockImplementation(() => {});

      const result = await apiKeyService.activateAPIKey('apikey-1');

      expect(result).toEqual(activeAPIKey);
      expect(mockAPIKeyModel.update).toHaveBeenCalledWith('apikey-1', { isActive: true });
    });

    it('应该停用 API Key', async () => {
      const activeAPIKey = { ...mockAPIKey, isActive: true };
      const inactiveAPIKey = { ...mockAPIKey, isActive: false };

      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(activeAPIKey);
      vi.mocked(mockAPIKeyModel.update).mockResolvedValue(inactiveAPIKey);
      vi.mocked(mockConfigCache.setAPIKey).mockImplementation(() => {});

      const result = await apiKeyService.deactivateAPIKey('apikey-1');

      expect(result).toEqual(inactiveAPIKey);
      expect(mockAPIKeyModel.update).toHaveBeenCalledWith('apikey-1', { isActive: false });
    });
  });

  describe('updateLastUsed', () => {
    it('应该更新最后使用时间', async () => {
      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(mockAPIKey);
      vi.mocked(mockAPIKeyModel.update).mockResolvedValue(mockAPIKey);
      vi.mocked(mockConfigCache.setAPIKey).mockImplementation(() => {});

      const result = await apiKeyService.updateLastUsed('apikey-1');

      expect(result).toBe(true);
      expect(mockAPIKeyModel.findById).toHaveBeenCalledWith('apikey-1');
      expect(mockAPIKeyModel.update).toHaveBeenCalledWith('apikey-1', {
        lastUsed: expect.any(Date)
      });
      expect(mockConfigCache.setAPIKey).toHaveBeenCalledWith(mockAPIKey, 300000);
    });

    it('应该返回 false 当 API Key 不存在', async () => {
      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(null);

      const result = await apiKeyService.updateLastUsed('non-existent');

      expect(result).toBe(false);
      expect(mockAPIKeyModel.update).not.toHaveBeenCalled();
    });
  });

  describe('validateAPIKey', () => {
    it('应该验证有效的 API Key', async () => {
      vi.mocked(mockAPIKeyModel.findByKeyHash).mockResolvedValue(mockAPIKey);

      const result = await apiKeyService.validateAPIKey('sk-test123');

      expect(result).toEqual(mockAPIKey);
      expect(mockAPIKeyModel.findByKeyHash).toHaveBeenCalledWith('sk-test123');
    });

    it('应该返回 null 当 API Key 无效', async () => {
      vi.mocked(mockAPIKeyModel.findByKeyHash).mockResolvedValue(null);

      const result = await apiKeyService.validateAPIKey('invalid-key');

      expect(result).toBeNull();
    });
  });

  describe('testAPIKey', () => {
    it('应该测试 API Key', async () => {
      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(mockAPIKey);

      const result = await apiKeyService.testAPIKey('apikey-1');

      expect(result).toHaveProperty('success');
      expect(result).toHaveProperty('responseTime');
      expect(mockAPIKeyModel.findById).toHaveBeenCalledWith('apikey-1');
    });

    it('应该返回错误当 API Key 不存在', async () => {
      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(null);

      const result = await apiKeyService.testAPIKey('non-existent');

      expect(result.success).toBe(false);
      expect(result.error).toBe('API Key not found');
    });
  });

  describe('rotateAPIKey', () => {
    it('应该轮换 API Key', async () => {
      const newKey = 'sk-new123';
      const updatedAPIKey = { ...mockAPIKey, keyHash: newKey };

      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(mockAPIKey);
      vi.mocked(mockAPIKeyModel.update).mockResolvedValue(updatedAPIKey);
      vi.mocked(mockConfigCache.setAPIKey).mockImplementation(() => {});

      const result = await apiKeyService.rotateAPIKey('apikey-1', newKey);

      expect(result).toEqual(updatedAPIKey);
      expect(mockAPIKeyModel.findById).toHaveBeenCalledWith('apikey-1');
      expect(mockAPIKeyModel.update).toHaveBeenCalledWith('apikey-1', {
        keyHash: newKey
      });
      expect(mockConfigCache.setAPIKey).toHaveBeenCalledWith(updatedAPIKey, 300000);
    });

    it('应该返回 null 当 API Key 不存在', async () => {
      vi.mocked(mockAPIKeyModel.findById).mockResolvedValue(null);

      const result = await apiKeyService.rotateAPIKey('non-existent', 'new-key');

      expect(result).toBeNull();
      expect(mockAPIKeyModel.update).not.toHaveBeenCalled();
    });
  });

  describe('validateAPIKeyConfig', () => {
    it('应该验证有效的配置', async () => {
      const config = {
        name: 'OpenAI Key 1',
        key: 'sk-test123',
        providerId: 'provider-1'
      };

      const result = await apiKeyService.validateAPIKeyConfig(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('应该拒绝无效的名称', async () => {
      const config = {
        name: '',
        key: 'sk-test123',
        providerId: 'provider-1'
      };

      const result = await apiKeyService.validateAPIKeyConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('API Key name is required');
    });

    it('应该拒绝无效的 Key', async () => {
      const config = {
        name: 'OpenAI Key 1',
        key: '',
        providerId: 'provider-1'
      };

      const result = await apiKeyService.validateAPIKeyConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('API Key value is required');
    });
  });

  describe('getUsageStats', () => {
    it('应该返回 API Key 使用统计', async () => {
      const stats = {
        apiKeyId: 'apikey-1',
        timeRange: 'month',
        totalRequests: 1000,
        successfulRequests: 950,
        failedRequests: 50,
        averageResponseTime: 250,
        lastUsed: new Date()
      };

      vi.mocked(mockAPIKeyModel.getUsageStats).mockResolvedValue(stats);

      const result = await apiKeyService.getUsageStats('apikey-1', 'month');

      expect(result).toEqual(stats);
      expect(mockAPIKeyModel.getUsageStats).toHaveBeenCalledWith('apikey-1', 'month');
    });
  });

  describe('refreshCache', () => {
    it('应该刷新缓存', async () => {
      vi.mocked(mockConfigCache.clearAPIKeys).mockImplementation(() => {});

      await apiKeyService.refreshCache();

      expect(mockConfigCache.clearAPIKeys).toHaveBeenCalled();
    });
  });

  describe('getStats', () => {
    it('应该返回 API Key 统计信息', async () => {
      const apiKeys = [
        { ...mockAPIKey, isActive: true, lastUsed: new Date() },
        { ...mockAPIKey, id: 'apikey-2', name: 'OpenAI Key 2', isActive: true, lastUsed: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        { ...mockAPIKey, id: 'apikey-3', name: 'OpenAI Key 3', isActive: false, lastUsed: null }
      ];

      vi.mocked(mockAPIKeyModel.findAll).mockResolvedValue(apiKeys);

      const result = await apiKeyService.getStats();

      expect(result.total).toBe(3);
      expect(result.active).toBe(2);
      expect(result.inactive).toBe(1);
      expect(result.recentlyUsed).toBe(1);
      expect(result.neverUsed).toBe(1);
      expect(result.stale).toBe(1);
    });
  });
}); 