import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { RoutingService } from '../src/services/routing';
import { AggregationService } from '../src/services/aggregation';
import { RateLimitingService } from '../src/services/rate-limiting';
import { ModelService } from '../src/services/model';
import { APIKeyService } from '../src/services/apikey';
import { ModelApiKeyPair, AggregationModel } from '../src/types';

// Mock dependencies
vi.mock('../src/services/aggregation');
vi.mock('../src/services/rate-limiting');
vi.mock('../src/services/model');
vi.mock('../src/services/apikey');

describe('RoutingService', () => {
  let routingService: RoutingService;
  let mockAggregationService: AggregationService;
  let mockRateLimitingService: RateLimitingService;
  let mockModelService: ModelService;
  let mockAPIKeyService: APIKeyService;

  const mockPair: ModelApiKeyPair = {
    id: 'pair-1',
    aggregationId: 'aggr-1',
    modelId: 'model-1',
    apiKeyId: 'apikey-1',
    priority: 1,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  const mockAggregation: AggregationModel = {
    id: 'aggr-1',
    name: 'gpt-3.5-turbo',
    modelApiKeyPairs: [mockPair],
    routingStrategy: 'round_robin',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date()
  };

  beforeEach(() => {
    mockAggregationService = new AggregationService() as any;
    mockRateLimitingService = new RateLimitingService() as any;
    mockModelService = new ModelService() as any;
    mockAPIKeyService = new APIKeyService() as any;
    
    routingService = new RoutingService(
      mockAggregationService,
      mockRateLimitingService,
      mockModelService,
      mockAPIKeyService
    );
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('selectModelApiKeyPair', () => {
    it('应该使用轮询策略选择模型-APIKey 对', async () => {
      const pairs = [
        { ...mockPair, id: 'pair-1' },
        { ...mockPair, id: 'pair-2', modelId: 'model-2', apiKeyId: 'apikey-2' },
        { ...mockPair, id: 'pair-3', modelId: 'model-3', apiKeyId: 'apikey-3' }
      ];

      const aggregation = { ...mockAggregation, routingStrategy: 'round_robin' as const };

      vi.mocked(mockAggregationService.getAggregation).mockResolvedValue(aggregation);
      vi.mocked(mockAggregationService.getModelApiKeyPairs).mockResolvedValue(pairs);
      vi.mocked(mockRateLimitingService.checkRateLimit).mockResolvedValue(true);
      vi.mocked(mockModelService.getModel).mockResolvedValue({ id: 'model-1', isActive: true } as any);
      vi.mocked(mockAPIKeyService.getAPIKey).mockResolvedValue({ id: 'apikey-1', isActive: true } as any);

      const result = await routingService.selectModelApiKeyPair('gpt-3.5-turbo', { estimatedTokens: 100 });

      expect(result).toBeDefined();
      expect(pairs).toContain(result);
      expect(mockAggregationService.getAggregation).toHaveBeenCalledWith('gpt-3.5-turbo');
      expect(mockAggregationService.getModelApiKeyPairs).toHaveBeenCalledWith('aggr-1');
    });

    it('应该使用优先级策略选择模型-APIKey 对', async () => {
      const pairs = [
        { ...mockPair, id: 'pair-1', priority: 3 },
        { ...mockPair, id: 'pair-2', modelId: 'model-2', apiKeyId: 'apikey-2', priority: 1 },
        { ...mockPair, id: 'pair-3', modelId: 'model-3', apiKeyId: 'apikey-3', priority: 2 }
      ];

      const aggregation = { ...mockAggregation, routingStrategy: 'priority' as const };

      vi.mocked(mockAggregationService.getAggregation).mockResolvedValue(aggregation);
      vi.mocked(mockAggregationService.getModelApiKeyPairs).mockResolvedValue(pairs);
      vi.mocked(mockRateLimitingService.checkRateLimit).mockResolvedValue(true);
      vi.mocked(mockModelService.getModel).mockResolvedValue({ id: 'model-2', isActive: true } as any);
      vi.mocked(mockAPIKeyService.getAPIKey).mockResolvedValue({ id: 'apikey-2', isActive: true } as any);

      const result = await routingService.selectModelApiKeyPair('gpt-3.5-turbo', { estimatedTokens: 100 });

      expect(result).toBeDefined();
      expect(result.priority).toBe(1); // 应该选择优先级最高的
    });

    it('应该过滤掉频率限制超限的模型-APIKey 对', async () => {
      const pairs = [
        { ...mockPair, id: 'pair-1' },
        { ...mockPair, id: 'pair-2', modelId: 'model-2', apiKeyId: 'apikey-2' }
      ];

      const aggregation = { ...mockAggregation, routingStrategy: 'round_robin' as const };

      vi.mocked(mockAggregationService.getAggregation).mockResolvedValue(aggregation);
      vi.mocked(mockAggregationService.getModelApiKeyPairs).mockResolvedValue(pairs);
      vi.mocked(mockRateLimitingService.checkRateLimit)
        .mockResolvedValueOnce(false) // pair-1 超限
        .mockResolvedValueOnce(true);  // pair-2 正常
      vi.mocked(mockModelService.getModel).mockResolvedValue({ id: 'model-2', isActive: true } as any);
      vi.mocked(mockAPIKeyService.getAPIKey).mockResolvedValue({ id: 'apikey-2', isActive: true } as any);

      const result = await routingService.selectModelApiKeyPair('gpt-3.5-turbo', { estimatedTokens: 100 });

      expect(result).toBeDefined();
      expect(result.id).toBe('pair-2'); // 应该选择未超限的
    });

    it('应该过滤掉非活跃的模型和 API Key', async () => {
      const pairs = [
        { ...mockPair, id: 'pair-1' },
        { ...mockPair, id: 'pair-2', modelId: 'model-2', apiKeyId: 'apikey-2' }
      ];

      const aggregation = { ...mockAggregation, routingStrategy: 'round_robin' as const };

      vi.mocked(mockAggregationService.getAggregation).mockResolvedValue(aggregation);
      vi.mocked(mockAggregationService.getModelApiKeyPairs).mockResolvedValue(pairs);
      vi.mocked(mockRateLimitingService.checkRateLimit).mockResolvedValue(true);
      vi.mocked(mockModelService.getModel)
        .mockResolvedValueOnce({ id: 'model-1', isActive: false } as any) // 非活跃模型
        .mockResolvedValueOnce({ id: 'model-2', isActive: true } as any);  // 活跃模型
      vi.mocked(mockAPIKeyService.getAPIKey)
        .mockResolvedValueOnce({ id: 'apikey-1', isActive: true } as any)
        .mockResolvedValueOnce({ id: 'apikey-2', isActive: true } as any);

      const result = await routingService.selectModelApiKeyPair('gpt-3.5-turbo', { estimatedTokens: 100 });

      expect(result).toBeDefined();
      expect(result.id).toBe('pair-2'); // 应该选择活跃的
    });

    it('应该抛出错误当没有可用的模型-APIKey 对', async () => {
      const pairs = [
        { ...mockPair, id: 'pair-1' }
      ];

      const aggregation = { ...mockAggregation, routingStrategy: 'round_robin' as const };

      vi.mocked(mockAggregationService.getAggregation).mockResolvedValue(aggregation);
      vi.mocked(mockAggregationService.getModelApiKeyPairs).mockResolvedValue(pairs);
      vi.mocked(mockRateLimitingService.checkRateLimit).mockResolvedValue(false); // 所有都超限
      vi.mocked(mockModelService.getModel).mockResolvedValue({ id: 'model-1', isActive: true } as any);
      vi.mocked(mockAPIKeyService.getAPIKey).mockResolvedValue({ id: 'apikey-1', isActive: true } as any);

      await expect(routingService.selectModelApiKeyPair('gpt-3.5-turbo', { estimatedTokens: 100 }))
        .rejects.toThrow('No available model-API key pairs');
    });

    it('应该抛出错误当聚合模型不存在', async () => {
      vi.mocked(mockAggregationService.getAggregation).mockResolvedValue(null);

      await expect(routingService.selectModelApiKeyPair('non-existent', { estimatedTokens: 100 }))
        .rejects.toThrow('Aggregation model not found');
    });
  });

  describe('getAvailablePairs', () => {
    it('应该返回可用的模型-APIKey 对', async () => {
      const pairs = [
        { ...mockPair, id: 'pair-1' },
        { ...mockPair, id: 'pair-2', modelId: 'model-2', apiKeyId: 'apikey-2' }
      ];

      vi.mocked(mockAggregationService.getModelApiKeyPairs).mockResolvedValue(pairs);
      vi.mocked(mockRateLimitingService.checkRateLimit).mockResolvedValue(true);
      vi.mocked(mockModelService.getModel).mockResolvedValue({ id: 'model-1', isActive: true } as any);
      vi.mocked(mockAPIKeyService.getAPIKey).mockResolvedValue({ id: 'apikey-1', isActive: true } as any);

      const result = await routingService.getAvailablePairs('aggr-1', { estimatedTokens: 100 });

      expect(result).toHaveLength(2);
      expect(result).toEqual(pairs);
    });

    it('应该过滤掉不可用的模型-APIKey 对', async () => {
      const pairs = [
        { ...mockPair, id: 'pair-1' },
        { ...mockPair, id: 'pair-2', modelId: 'model-2', apiKeyId: 'apikey-2' }
      ];

      vi.mocked(mockAggregationService.getModelApiKeyPairs).mockResolvedValue(pairs);
      vi.mocked(mockRateLimitingService.checkRateLimit)
        .mockResolvedValueOnce(false) // pair-1 不可用
        .mockResolvedValueOnce(true);  // pair-2 可用
      vi.mocked(mockModelService.getModel).mockResolvedValue({ id: 'model-2', isActive: true } as any);
      vi.mocked(mockAPIKeyService.getAPIKey).mockResolvedValue({ id: 'apikey-2', isActive: true } as any);

      const result = await routingService.getAvailablePairs('aggr-1', { estimatedTokens: 100 });

      expect(result).toHaveLength(1);
      expect(result[0].id).toBe('pair-2');
    });
  });

  describe('checkAvailability', () => {
    it('应该检查模型-APIKey 对的可用性', async () => {
      vi.mocked(mockModelService.getModel).mockResolvedValue({ id: 'model-1', isActive: true } as any);
      vi.mocked(mockAPIKeyService.getAPIKey).mockResolvedValue({ id: 'apikey-1', isActive: true } as any);
      vi.mocked(mockRateLimitingService.checkRateLimit).mockResolvedValue(true);

      const result = await routingService.checkAvailability(mockPair, { estimatedTokens: 100 });

      expect(result).toBe(true);
      expect(mockModelService.getModel).toHaveBeenCalledWith('model-1');
      expect(mockAPIKeyService.getAPIKey).toHaveBeenCalledWith('apikey-1');
      expect(mockRateLimitingService.checkRateLimit).toHaveBeenCalledWith('model-1', 'apikey-1', 100);
    });

    it('应该返回 false 当模型非活跃', async () => {
      vi.mocked(mockModelService.getModel).mockResolvedValue({ id: 'model-1', isActive: false } as any);

      const result = await routingService.checkAvailability(mockPair, { estimatedTokens: 100 });

      expect(result).toBe(false);
      expect(mockAPIKeyService.getAPIKey).not.toHaveBeenCalled();
      expect(mockRateLimitingService.checkRateLimit).not.toHaveBeenCalled();
    });

    it('应该返回 false 当 API Key 非活跃', async () => {
      vi.mocked(mockModelService.getModel).mockResolvedValue({ id: 'model-1', isActive: true } as any);
      vi.mocked(mockAPIKeyService.getAPIKey).mockResolvedValue({ id: 'apikey-1', isActive: false } as any);

      const result = await routingService.checkAvailability(mockPair, { estimatedTokens: 100 });

      expect(result).toBe(false);
      expect(mockRateLimitingService.checkRateLimit).not.toHaveBeenCalled();
    });

    it('应该返回 false 当频率限制超限', async () => {
      vi.mocked(mockModelService.getModel).mockResolvedValue({ id: 'model-1', isActive: true } as any);
      vi.mocked(mockAPIKeyService.getAPIKey).mockResolvedValue({ id: 'apikey-1', isActive: true } as any);
      vi.mocked(mockRateLimitingService.checkRateLimit).mockResolvedValue(false);

      const result = await routingService.checkAvailability(mockPair, { estimatedTokens: 100 });

      expect(result).toBe(false);
    });
  });

  describe('applyRoundRobinStrategy', () => {
    it('应该使用轮询策略选择模型-APIKey 对', async () => {
      const pairs = [
        { ...mockPair, id: 'pair-1' },
        { ...mockPair, id: 'pair-2', modelId: 'model-2', apiKeyId: 'apikey-2' },
        { ...mockPair, id: 'pair-3', modelId: 'model-3', apiKeyId: 'apikey-3' }
      ];

      const result1 = await routingService.applyRoundRobinStrategy(pairs);
      const result2 = await routingService.applyRoundRobinStrategy(pairs);
      const result3 = await routingService.applyRoundRobinStrategy(pairs);

      expect(result1).toBeDefined();
      expect(result2).toBeDefined();
      expect(result3).toBeDefined();
      expect(pairs).toContain(result1);
      expect(pairs).toContain(result2);
      expect(pairs).toContain(result3);
    });
  });

  describe('applyPriorityStrategy', () => {
    it('应该使用优先级策略选择模型-APIKey 对', async () => {
      const pairs = [
        { ...mockPair, id: 'pair-1', priority: 3 },
        { ...mockPair, id: 'pair-2', modelId: 'model-2', apiKeyId: 'apikey-2', priority: 1 },
        { ...mockPair, id: 'pair-3', modelId: 'model-3', apiKeyId: 'apikey-3', priority: 2 }
      ];

      const result = await routingService.applyPriorityStrategy(pairs);

      expect(result).toBeDefined();
      expect(result.priority).toBe(1); // 应该选择优先级最高的
    });

    it('应该处理相同优先级的情况', async () => {
      const pairs = [
        { ...mockPair, id: 'pair-1', priority: 1 },
        { ...mockPair, id: 'pair-2', modelId: 'model-2', apiKeyId: 'apikey-2', priority: 1 }
      ];

      const result = await routingService.applyPriorityStrategy(pairs);

      expect(result).toBeDefined();
      expect(result.priority).toBe(1);
    });
  });

  describe('validateRoutingConfig', () => {
    it('应该验证有效的路由配置', async () => {
      const config = {
        aggregationName: 'gpt-3.5-turbo',
        routingStrategy: 'round_robin' as const
      };

      const result = await routingService.validateRoutingConfig(config);

      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('应该拒绝无效的聚合模型名称', async () => {
      const config = {
        aggregationName: '',
        routingStrategy: 'round_robin' as const
      };

      const result = await routingService.validateRoutingConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Aggregation name is required');
    });

    it('应该拒绝无效的路由策略', async () => {
      const config = {
        aggregationName: 'gpt-3.5-turbo',
        routingStrategy: 'invalid' as any
      };

      const result = await routingService.validateRoutingConfig(config);

      expect(result.isValid).toBe(false);
      expect(result.errors).toContain('Invalid routing strategy');
    });
  });

  describe('getStats', () => {
    it('应该返回路由统计信息', async () => {
      const aggregations = [
        { ...mockAggregation, routingStrategy: 'round_robin' as const },
        { ...mockAggregation, id: 'aggr-2', name: 'gpt-4', routingStrategy: 'priority' as const }
      ];

      vi.mocked(mockAggregationService.getAllAggregations).mockResolvedValue(aggregations);

      const result = await routingService.getStats();

      expect(result.totalAggregations).toBe(2);
      expect(result.byStrategy.round_robin).toBe(1);
      expect(result.byStrategy.priority).toBe(1);
    });
  });
}); 