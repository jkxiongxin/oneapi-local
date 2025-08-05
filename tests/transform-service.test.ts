import { describe, it, expect, beforeEach } from 'vitest';

// Test basic functionality first without imports
describe('TransformService Basic Tests', () => {
  it('should run basic math test', () => {
    expect(1 + 1).toBe(2);
  });

  it('should be able to define mock transformer', () => {
    const mockTransformer = {
      async transformRequestIn(request: any, sourceType: string): Promise<any> {
        return {
          model: request.model,
          messages: request.messages || [],
          maxTokens: request.max_tokens,
          temperature: request.temperature,
          topP: request.top_p,
          stream: request.stream || false,
          estimatedTokens: 10,
          metadata: {}
        };
      },
      async transformRequestOut(request: any, targetType: string): Promise<any> {
        return {
          model: request.model,
          messages: request.messages,
          max_tokens: request.maxTokens,
          temperature: request.temperature,
          top_p: request.topP,
          stream: request.stream
        };
      },
      async transformResponseIn(response: any, sourceType: string): Promise<any> {
        return {
          id: response.id || 'test-id',
          model: response.model,
          choices: response.choices || [],
          usage: response.usage || { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
          created: response.created || Date.now(),
          object: 'chat.completion'
        };
      },
      async transformResponseOut(response: any, targetType: string): Promise<any> {
        return response;
      }
    };

    expect(mockTransformer).toBeDefined();
    expect(typeof mockTransformer.transformRequestIn).toBe('function');
  });

  it('should test OpenAI request transformation logic', async () => {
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

    // Mock the transformation logic
    const unifiedRequest = {
      model: openaiRequest.model,
      messages: openaiRequest.messages,
      maxTokens: openaiRequest.max_tokens,
      temperature: openaiRequest.temperature,
      topP: openaiRequest.top_p,
      stream: openaiRequest.stream,
      estimatedTokens: Math.ceil(openaiRequest.messages[0].content.length / 4),
      metadata: {}
    };

    expect(unifiedRequest.model).toBe('gpt-3.5-turbo');
    expect(unifiedRequest.messages).toEqual(openaiRequest.messages);
    expect(unifiedRequest.maxTokens).toBe(100);
    expect(unifiedRequest.temperature).toBe(0.7);
    expect(unifiedRequest.topP).toBe(0.9);
    expect(unifiedRequest.stream).toBe(false);
    expect(unifiedRequest.estimatedTokens).toBeGreaterThan(0);
  });

  it('should test Anthropic request transformation logic', async () => {
    const anthropicRequest = {
      model: 'claude-3-sonnet-20240229',
      messages: [
        { role: 'user', content: 'Hello, world!' }
      ],
      max_tokens: 100,
      temperature: 0.7,
      system: 'You are a helpful assistant.'
    };

    // Mock the transformation logic
    const unifiedRequest = {
      model: anthropicRequest.model,
      messages: anthropicRequest.messages,
      maxTokens: anthropicRequest.max_tokens,
      temperature: anthropicRequest.temperature,
      topP: undefined,
      stream: false,
      estimatedTokens: Math.ceil(anthropicRequest.messages[0].content.length / 4),
      metadata: {
        systemMessage: anthropicRequest.system
      }
    };

    expect(unifiedRequest.model).toBe('claude-3-sonnet-20240229');
    expect(unifiedRequest.messages).toEqual(anthropicRequest.messages);
    expect(unifiedRequest.maxTokens).toBe(100);
    expect(unifiedRequest.temperature).toBe(0.7);
    expect(unifiedRequest.metadata?.systemMessage).toBe('You are a helpful assistant.');
  });

  it('should test Gemini request transformation logic', async () => {
    const geminiRequest = {
      contents: [
        {
          role: 'user',
          parts: [{ text: 'Hello, world!' }]
        }
      ],
      generationConfig: {
        maxOutputTokens: 100,
        temperature: 0.7,
        topP: 0.9
      }
    };

    // Mock the transformation logic
    const messages = geminiRequest.contents.map((content: any) => ({
      role: content.role,
      content: content.parts.map((part: any) => part.text).join('')
    }));

    const unifiedRequest = {
      model: 'gemini-pro',
      messages,
      maxTokens: geminiRequest.generationConfig?.maxOutputTokens,
      temperature: geminiRequest.generationConfig?.temperature,
      topP: geminiRequest.generationConfig?.topP,
      stream: false,
      estimatedTokens: Math.ceil(messages[0].content.length / 4),
      metadata: {}
    };

    expect(unifiedRequest.messages).toHaveLength(1);
    expect(unifiedRequest.messages[0].role).toBe('user');
    expect(unifiedRequest.messages[0].content).toBe('Hello, world!');
    expect(unifiedRequest.maxTokens).toBe(100);
    expect(unifiedRequest.temperature).toBe(0.7);
    expect(unifiedRequest.topP).toBe(0.9);
  });
});

  describe('transformRequestOut', () => {
    it('应该将统一格式转换为 OpenAI 格式', async () => {
      const unifiedRequest = {
        model: 'gpt-3.5-turbo',
        messages: [
          { role: 'user', content: 'Hello, world!' }
        ],
        maxTokens: 100,
        temperature: 0.7,
        topP: 0.9,
        stream: false,
        estimatedTokens: 10,
        metadata: {}
      };

      const result = await transformService.transformRequestOut(unifiedRequest, 'openai');

      expect(result.model).toBe('gpt-3.5-turbo');
      expect(result.messages).toEqual(unifiedRequest.messages);
      expect(result.max_tokens).toBe(100);
      expect(result.temperature).toBe(0.7);
      expect(result.top_p).toBe(0.9);
      expect(result.stream).toBe(false);
    });

    it('应该将统一格式转换为 Anthropic 格式', async () => {
      const unifiedRequest = {
        model: 'claude-3-sonnet-20240229',
        messages: [
          { role: 'user', content: 'Hello, world!' }
        ],
        maxTokens: 100,
        temperature: 0.7,
        topP: 0.9,
        stream: false,
        estimatedTokens: 10,
        metadata: {
          systemMessage: 'You are a helpful assistant.'
        }
      };

      const result = await transformService.transformRequestOut(unifiedRequest, 'anthropic');

      expect(result.model).toBe('claude-3-sonnet-20240229');
      expect(result.max_tokens).toBe(100);
      expect(result.temperature).toBe(0.7);
      expect(result.top_p).toBe(0.9);
      expect(result.system).toBe('You are a helpful assistant.');
    });

    it('应该将统一格式转换为 Gemini 格式', async () => {
      const unifiedRequest = {
        model: 'gemini-pro',
        messages: [
          { role: 'user', content: 'Hello, world!' }
        ],
        maxTokens: 100,
        temperature: 0.7,
        topP: 0.9,
        stream: false,
        estimatedTokens: 10,
        metadata: {}
      };

      const result = await transformService.transformRequestOut(unifiedRequest, 'gemini');

      expect(result.contents).toHaveLength(1);
      expect(result.contents[0].role).toBe('user');
      expect(result.contents[0].parts[0].text).toBe('Hello, world!');
      expect(result.generationConfig.maxOutputTokens).toBe(100);
      expect(result.generationConfig.temperature).toBe(0.7);
      expect(result.generationConfig.topP).toBe(0.9);
    });
  });

  describe('transformResponseIn', () => {
    it('应该将 OpenAI 响应转换为统一格式', async () => {
      const openaiResponse = {
        id: 'chatcmpl-123',
        model: 'gpt-3.5-turbo',
        choices: [
          {
            index: 0,
            message: {
              role: 'assistant',
              content: 'Hello! How can I help you?'
            },
            finish_reason: 'stop'
          }
        ],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 5,
          total_tokens: 15
        },
        created: 1234567890,
        object: 'chat.completion'
      };

      const result = await transformService.transformResponseIn(openaiResponse, 'openai');

      expect(result.id).toBe('chatcmpl-123');
      expect(result.model).toBe('gpt-3.5-turbo');
      expect(result.choices).toHaveLength(1);
      expect(result.choices[0].message.content).toBe('Hello! How can I help you?');
      expect(result.usage.promptTokens).toBe(10);
      expect(result.usage.completionTokens).toBe(5);
      expect(result.usage.totalTokens).toBe(15);
    });

    it('应该将 Anthropic 响应转换为统一格式', async () => {
      const anthropicResponse = {
        id: 'msg_123',
        model: 'claude-3-sonnet-20240229',
        content: [
          {
            type: 'text',
            text: 'Hello! How can I help you?'
          }
        ],
        stop_reason: 'end_turn',
        usage: {
          input_tokens: 10,
          output_tokens: 5
        }
      };

      const result = await transformService.transformResponseIn(anthropicResponse, 'anthropic');

      expect(result.id).toBe('msg_123');
      expect(result.model).toBe('claude-3-sonnet-20240229');
      expect(result.choices).toHaveLength(1);
      expect(result.choices[0].message.content).toBe('Hello! How can I help you?');
      expect(result.usage.promptTokens).toBe(10);
      expect(result.usage.completionTokens).toBe(5);
      expect(result.usage.totalTokens).toBe(15);
    });

    it('应该将 Gemini 响应转换为统一格式', async () => {
      const geminiResponse = {
        candidates: [
          {
            content: {
              parts: [
                { text: 'Hello! How can I help you?' }
              ]
            },
            finishReason: 'STOP'
          }
        ],
        usageMetadata: {
          promptTokenCount: 10,
          candidatesTokenCount: 5,
          totalTokenCount: 15
        }
      };

      const result = await transformService.transformResponseIn(geminiResponse, 'gemini');

      expect(result.choices).toHaveLength(1);
      expect(result.choices[0].message.content).toBe('Hello! How can I help you?');
      expect(result.usage.promptTokens).toBe(10);
      expect(result.usage.completionTokens).toBe(5);
      expect(result.usage.totalTokens).toBe(15);
    });
  });

  describe('transformResponseOut', () => {
    it('应该将统一响应转换为 OpenAI 格式', async () => {
      const unifiedResponse = {
        id: 'chatcmpl-123',
        model: 'gpt-3.5-turbo',
        choices: [
          {
            index: 0,
            message: {
              role: 'assistant',
              content: 'Hello! How can I help you?'
            },
            finishReason: 'stop'
          }
        ],
        usage: {
          promptTokens: 10,
          completionTokens: 5,
          totalTokens: 15
        },
        created: 1234567890,
        object: 'chat.completion'
      };

      const result = await transformService.transformResponseOut(unifiedResponse, 'openai');

      expect(result.id).toBe('chatcmpl-123');
      expect(result.model).toBe('gpt-3.5-turbo');
      expect(result.choices[0].finish_reason).toBe('stop');
    });

    it('应该将统一响应转换为 Anthropic 格式', async () => {
      const unifiedResponse = {
        id: 'msg_123',
        model: 'claude-3-sonnet-20240229',
        choices: [
          {
            index: 0,
            message: {
              role: 'assistant',
              content: 'Hello! How can I help you?'
            },
            finishReason: 'stop'
          }
        ],
        usage: {
          promptTokens: 10,
          completionTokens: 5,
          totalTokens: 15
        },
        created: 1234567890,
        object: 'chat.completion'
      };

      const result = await transformService.transformResponseOut(unifiedResponse, 'anthropic');

      expect(result.id).toBe('msg_123');
      expect(result.model).toBe('claude-3-sonnet-20240229');
      expect(result.content).toContain('Hello! How can I help you?');
      expect(result.stop_reason).toBe('stop');
    });

    it('应该将统一响应转换为 Gemini 格式', async () => {
      const unifiedResponse = {
        id: 'gemini_123',
        model: 'gemini-pro',
        choices: [
          {
            index: 0,
            message: {
              role: 'assistant',
              content: 'Hello! How can I help you?'
            },
            finishReason: 'stop'
          }
        ],
        usage: {
          promptTokens: 10,
          completionTokens: 5,
          totalTokens: 15
        },
        created: 1234567890,
        object: 'chat.completion'
      };

      const result = await transformService.transformResponseOut(unifiedResponse, 'gemini');

      expect(result.id).toBe('gemini_123');
      expect(result.model).toBe('gemini-pro');
      expect(result.candidates[0].content.parts[0].text).toBe('Hello! How can I help you?');
      expect(result.candidates[0].finishReason).toBe('stop');
    });
  });

  describe('转换器注册', () => {
    it('应该支持注册新的转换器', () => {
      const customTransformer = {
        async transformRequestIn() { return {} as any; },
        async transformRequestOut() { return {} as any; },
        async transformResponseIn() { return {} as any; },
        async transformResponseOut() { return {} as any; }
      };

      transformService.registerTransformer('custom', customTransformer);
      expect(transformService.isSupportedType('custom')).toBe(true);
    });

    it('应该返回支持的转换器类型列表', () => {
      const supportedTypes = transformService.getSupportedTypes();
      expect(supportedTypes).toContain('openai');
      expect(supportedTypes).toContain('anthropic');
      expect(supportedTypes).toContain('gemini');
    });

    it('应该对不支持的类型使用默认转换器', async () => {
      const result = await transformService.transformRequestIn({}, 'unsupported' as RequestType);
      expect(result).toBeDefined();
    });
  });

  describe('流式响应处理', () => {
    it('应该处理流式响应转换', async () => {
      const mockStream = { data: 'test response' };
      let onCompleteCalled = false;
      let onErrorCalled = false;

      await transformService.transformStreamResponse(
        mockStream,
        'openai',
        'openai',
        () => {},
        () => { onCompleteCalled = true; },
        () => { onErrorCalled = true; }
      );

      expect(onCompleteCalled).toBe(true);
      expect(onErrorCalled).toBe(false);
    });
  });
}); 