import { describe, it, expect, beforeEach } from 'vitest';
import { TransformService } from '../src/services/transform';
import type { RequestType, ProviderType } from '../src/types';

describe('TransformService', () => {
  let transformService: TransformService;

  beforeEach(() => {
    transformService = new TransformService();
  });

  describe('Basic functionality', () => {
    it('should create an instance', () => {
      expect(transformService).toBeDefined();
      expect(transformService).toBeInstanceOf(TransformService);
    });

    it('should have required methods', () => {
      expect(typeof transformService.transformRequestIn).toBe('function');
      expect(typeof transformService.transformRequestOut).toBe('function');
      expect(typeof transformService.transformResponseIn).toBe('function');
      expect(typeof transformService.transformResponseOut).toBe('function');
    });

    it('should support transformer registration', () => {
      expect(typeof transformService.registerTransformer).toBe('function');
      expect(typeof transformService.isSupportedType).toBe('function');
      expect(typeof transformService.getSupportedTypes).toBe('function');
    });
  });

  describe('OpenAI format transformation', () => {
    it('should transform OpenAI request to unified format', async () => {
      const openaiRequest = {
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'user', content: 'Hello, world!' }
        ],
        max_tokens: 100,
        temperature: 0.7,
        top_p: 0.9,
        stream: false
      };

      const result = await transformService.transformRequestIn(openaiRequest, 'openai' as RequestType);

      expect(result.model).toBe('gpt-3.5-turbo');
      expect(result.messages).toEqual(openaiRequest.messages);
      expect(result.maxTokens).toBe(100);
      expect(result.temperature).toBe(0.7);
      expect(result.topP).toBe(0.9);
      expect(result.stream).toBe(false);
      expect(result.estimatedTokens).toBeGreaterThan(0);
    });

    it('should transform unified format to OpenAI request', async () => {
      const unifiedRequest = {
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'user' as const, content: 'Hello, world!' }
        ],
        maxTokens: 100,
        temperature: 0.7,
        topP: 0.9,
        stream: false,
        estimatedTokens: 10,
        metadata: {}
      };

      const result = await transformService.transformRequestOut(unifiedRequest, 'openai' as ProviderType);

      expect(result.model).toBe('gpt-3.5-turbo');
      expect(result.messages).toEqual(unifiedRequest.messages);
      expect(result.max_tokens).toBe(100);
      expect(result.temperature).toBe(0.7);
      expect(result.top_p).toBe(0.9);
      expect(result.stream).toBe(false);
    });
  });
});
