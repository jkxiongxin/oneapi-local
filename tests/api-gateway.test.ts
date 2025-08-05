import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { APIGateway } from '../src/gateway';
import { Request, Response } from 'express';

// Mock dependencies
vi.mock('../src/services/aggregation');
vi.mock('../src/services/routing');
vi.mock('../src/services/rate-limiting');
vi.mock('../src/services/provider');
vi.mock('../src/services/model');
vi.mock('../src/gateway/request-handler');
vi.mock('../src/gateway/response-handler');

describe('APIGateway', () => {
  let apiGateway: APIGateway;
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: any;

  beforeEach(() => {
    apiGateway = new APIGateway();
    
    mockReq = {
      body: {
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'user', content: 'Hello, world!' }
        ]
      },
      headers: {
        'content-type': 'application/json',
        'user-agent': 'test-client'
      },
      path: '/v1/chat/completions'
    };

    mockRes = {
      json: vi.fn(),
      status: vi.fn(() => mockRes as Response)
    };

    mockNext = vi.fn();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe('handleRequest', () => {
    it('should process valid requests successfully', async () => {
      // Mock successful flow
      const mockAggregationModel = {
        id: 'aggr-1',
        name: 'gpt-3.5-turbo',
        modelApiKeyPairs: [],
        routingStrategy: 'round_robin' as const,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const mockPairs = [
        {
          id: 'pair-1',
          aggregationId: 'aggr-1',
          modelId: 'model-1',
          apiKeyId: 'key-1',
          priority: 1,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ];

      const mockModel = {
        id: 'model-1',
        name: 'gpt-3.5-turbo',
        providerId: 'provider-1',
        contextSize: 4096,
        rateLimits: [],
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const mockProvider = {
        id: 'provider-1',
        name: 'OpenAI',
        type: 'openai' as const,
        baseUrl: 'https://api.openai.com',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const mockApiKey = {
        id: 'key-1',
        name: 'Test Key',
        keyHash: 'sk-test123',
        providerId: 'provider-1',
        isActive: true,
        lastUsed: new Date(),
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const mockResponse = {
        id: 'resp-1',
        model: 'gpt-3.5-turbo',
        choices: [
          {
            index: 0,
            message: { role: 'assistant' as const, content: 'Hello! How can I help you?' },
            finishReason: 'stop'
          }
        ],
        usage: {
          promptTokens: 10,
          completionTokens: 15,
          totalTokens: 25
        },
        created: Math.floor(Date.now() / 1000),
        object: 'chat.completion'
      };

      // Setup mocks
      (apiGateway as any).aggregationService.getByName = vi.fn().mockResolvedValue(mockAggregationModel);
      (apiGateway as any).routingService.getAvailablePairs = vi.fn().mockResolvedValue(mockPairs);
      (apiGateway as any).rateLimitingService.checkRateLimit = vi.fn().mockResolvedValue(true);
      (apiGateway as any).modelService.getById = vi.fn().mockResolvedValue(mockModel);
      (apiGateway as any).providerService.getById = vi.fn().mockResolvedValue(mockProvider);
      (apiGateway as any).providerService.getApiKeyById = vi.fn().mockResolvedValue(mockApiKey);
      (apiGateway as any).requestHandler.processRequest = vi.fn().mockResolvedValue(mockResponse);
      (apiGateway as any).responseHandler.processResponse = vi.fn().mockResolvedValue(mockResponse);

      await apiGateway.handleRequest(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.json).toHaveBeenCalledWith(mockResponse);
    });

    it('should handle missing aggregation model', async () => {
      (apiGateway as any).aggregationService.getByName = vi.fn().mockResolvedValue(null);

      await apiGateway.handleRequest(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            message: "Aggregation model 'gpt-3.5-turbo' not found"
          })
        })
      );
    });

    it('should handle no available pairs', async () => {
      const mockAggregationModel = {
        id: 'aggr-1',
        name: 'gpt-3.5-turbo',
        modelApiKeyPairs: [],
        routingStrategy: 'round_robin' as const,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      (apiGateway as any).aggregationService.getByName = vi.fn().mockResolvedValue(mockAggregationModel);
      (apiGateway as any).routingService.getAvailablePairs = vi.fn().mockResolvedValue([]);

      await apiGateway.handleRequest(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            message: 'No available model-API key pairs'
          })
        })
      );
    });

    it('should handle rate limiting', async () => {
      const mockAggregationModel = {
        id: 'aggr-1',
        name: 'gpt-3.5-turbo',
        modelApiKeyPairs: [],
        routingStrategy: 'round_robin' as const,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      const mockPairs = [
        {
          id: 'pair-1',
          aggregationId: 'aggr-1',
          modelId: 'model-1',
          apiKeyId: 'key-1',
          priority: 1,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date()
        }
      ];

      (apiGateway as any).aggregationService.getByName = vi.fn().mockResolvedValue(mockAggregationModel);
      (apiGateway as any).routingService.getAvailablePairs = vi.fn().mockResolvedValue(mockPairs);
      (apiGateway as any).rateLimitingService.checkRateLimit = vi.fn().mockResolvedValue(false);

      await apiGateway.handleRequest(mockReq as Request, mockRes as Response, mockNext);

      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: expect.objectContaining({
            message: 'All available providers failed or are rate limited'
          })
        })
      );
    });
  });

  describe('parseRequest', () => {
    it('should parse valid requests', async () => {
      const result = await (apiGateway as any).parseRequest(mockReq);

      expect(result).toEqual({
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: 'Hello, world!' }],
        maxTokens: undefined,
        temperature: undefined,
        topP: undefined,
        stream: false,
        estimatedTokens: expect.any(Number),
        metadata: expect.any(Object)
      });
    });

    it('should reject requests without model', async () => {
      mockReq.body = { messages: [] };

      await expect((apiGateway as any).parseRequest(mockReq))
        .rejects.toThrow('Model is required');
    });

    it('should reject requests without messages', async () => {
      mockReq.body = { model: 'gpt-3.5-turbo' };

      await expect((apiGateway as any).parseRequest(mockReq))
        .rejects.toThrow('Messages array is required');
    });
  });

  describe('determineRequestType', () => {
    it('should detect OpenAI requests by default', () => {
      const result = (apiGateway as any).determineRequestType(mockReq);
      expect(result).toBe('openai');
    });

    it('should detect Anthropic requests', () => {
      mockReq.path = '/v1/messages';
      mockReq.headers!['user-agent'] = 'anthropic-client';

      const result = (apiGateway as any).determineRequestType(mockReq);
      expect(result).toBe('anthropic');
    });

    it('should detect Gemini requests', () => {
      mockReq.path = '/v1/gemini';

      const result = (apiGateway as any).determineRequestType(mockReq);
      expect(result).toBe('gemini');
    });
  });

  describe('estimateTokens', () => {
    it('should estimate tokens for text messages', () => {
      const messages = [
        { role: 'user', content: 'This is a test message with some text' }
      ];

      const result = (apiGateway as any).estimateTokens(messages);
      expect(result).toBeGreaterThan(0);
    });

    it('should handle multi-part content', () => {
      const messages = [
        { 
          role: 'user', 
          content: [
            { type: 'text', text: 'This is text content' },
            { type: 'image', image: { url: 'test.jpg' } }
          ]
        }
      ];

      const result = (apiGateway as any).estimateTokens(messages);
      expect(result).toBeGreaterThan(0);
    });
  });
});