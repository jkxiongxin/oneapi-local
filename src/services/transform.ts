import { 
  UnifiedRequest, 
  UnifiedResponse, 
  RequestType, 
  ProviderType,
  Message
} from '../types';

/**
 * LLMs 转换器接口
 * 这个接口定义了与 LLMs 项目集成的转换器
 */
interface LLMSTransformer {
  /**
   * 将输入请求转换为统一格式
   */
  transformRequestIn(request: any, sourceType: RequestType): Promise<UnifiedRequest>;
  
  /**
   * 将统一请求转换为目标提供商格式
   */
  transformRequestOut(request: UnifiedRequest, targetType: ProviderType): Promise<any>;
  
  /**
   * 将提供商响应转换为统一格式
   */
  transformResponseIn(response: any, sourceType: ProviderType): Promise<UnifiedResponse>;
  
  /**
   * 将统一响应转换为目标格式
   */
  transformResponseOut(response: UnifiedResponse, targetType: RequestType): Promise<any>;
}

/**
 * 转换器注册表
 */
interface TransformerRegistry {
  [key: string]: LLMSTransformer;
}

/**
 * TransformService - 基于 LLMs 项目的格式转换服务
 * 
 * 职责：
 * 1. 管理不同提供商之间的格式转换
 * 2. 提供统一的转换接口
 * 3. 支持扩展新的提供商类型
 * 4. 处理流式响应转换
 */
export class TransformService {
  private transformers: TransformerRegistry = {};
  private defaultTransformer: LLMSTransformer;

  constructor() {
    // 初始化默认转换器
    this.defaultTransformer = new DefaultTransformer();
    this.initializeTransformers();
  }

  /**
   * 初始化转换器
   */
  private initializeTransformers(): void {
    // 注册内置转换器
    this.registerTransformer('openai', new OpenAITransformer());
    this.registerTransformer('anthropic', new AnthropicTransformer());
    this.registerTransformer('gemini', new GeminiTransformer());
  }

  /**
   * 注册转换器
   */
  public registerTransformer(type: string, transformer: LLMSTransformer): void {
    this.transformers[type] = transformer;
  }

  /**
   * 获取转换器
   */
  public getTransformer(type: string): LLMSTransformer {
    return this.transformers[type] || this.defaultTransformer;
  }

  /**
   * 将输入请求转换为统一格式
   */
  public async transformRequestIn(
    request: any, 
    sourceType: RequestType
  ): Promise<UnifiedRequest> {
    const transformer = this.getTransformer(sourceType);
    return await transformer.transformRequestIn(request, sourceType);
  }

  /**
   * 将统一请求转换为目标提供商格式
   */
  public async transformRequestOut(
    request: UnifiedRequest, 
    targetType: ProviderType
  ): Promise<any> {
    const transformer = this.getTransformer(targetType);
    return await transformer.transformRequestOut(request, targetType);
  }

  /**
   * 将提供商响应转换为统一格式
   */
  public async transformResponseIn(
    response: any, 
    sourceType: ProviderType
  ): Promise<UnifiedResponse> {
    const transformer = this.getTransformer(sourceType);
    return await transformer.transformResponseIn(response, sourceType);
  }

  /**
   * 将统一响应转换为目标格式
   */
  public async transformResponseOut(
    response: UnifiedResponse, 
    targetType: RequestType
  ): Promise<any> {
    const transformer = this.getTransformer(targetType);
    return await transformer.transformResponseOut(response, targetType);
  }

  /**
   * 处理流式响应转换
   */
  public async transformStreamResponse(
    stream: any,
    sourceType: ProviderType,
    targetType: RequestType,
    onChunk: (chunk: any) => void,
    onComplete: (finalResponse: UnifiedResponse) => void,
    onError: (error: Error) => void
  ): Promise<void> {
    try {
      const transformer = this.getTransformer(sourceType);
      
      // 这里可以扩展为支持流式转换
      // 目前先使用非流式转换
      const unifiedResponse = await transformer.transformResponseIn(stream, sourceType);
      const finalResponse = await this.transformResponseOut(unifiedResponse, targetType);
      
      // 使用参数以避免编译警告
      onChunk(finalResponse);
      onComplete(unifiedResponse);
    } catch (error) {
      onError(error instanceof Error ? error : new Error('Stream transformation failed'));
    }
  }

  /**
   * 验证转换器是否支持指定的类型
   */
  public isSupportedType(type: string): boolean {
    return type in this.transformers;
  }

  /**
   * 获取所有支持的转换器类型
   */
  public getSupportedTypes(): string[] {
    return Object.keys(this.transformers);
  }
}

/**
 * 默认转换器实现
 * 当没有找到特定转换器时使用
 */
class DefaultTransformer implements LLMSTransformer {
  async transformRequestIn(request: any, _sourceType: RequestType): Promise<UnifiedRequest> {
    // 基础转换逻辑
    return {
      model: request.model,
      messages: request.messages || [],
      maxTokens: request.max_tokens || request.maxTokens,
      temperature: request.temperature,
      topP: request.top_p || request.topP,
      stream: request.stream || false,
      estimatedTokens: this.estimateTokens(request.messages || []),
      metadata: {
        originalRequest: request,
        sourceType: _sourceType
      }
    };
  }

  async transformRequestOut(request: UnifiedRequest, _targetType: ProviderType): Promise<any> {
    // 基础转换逻辑
    return {
      model: request.model,
      messages: request.messages,
      max_tokens: request.maxTokens,
      temperature: request.temperature,
      top_p: request.topP,
      stream: request.stream
    };
  }

  async transformResponseIn(response: any, _sourceType: ProviderType): Promise<UnifiedResponse> {
    // 基础转换逻辑
    return {
      id: response.id || `resp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      model: response.model,
      choices: response.choices || [],
      usage: response.usage || {
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0
      },
      created: response.created || Math.floor(Date.now() / 1000),
      object: response.object || 'chat.completion'
    };
  }

  async transformResponseOut(response: UnifiedResponse, _targetType: RequestType): Promise<any> {
    // 基础转换逻辑
    return {
      id: response.id,
      model: response.model,
      choices: response.choices,
      usage: response.usage,
      created: response.created,
      object: response.object
    };
  }

  private estimateTokens(messages: Message[]): number {
    let totalTokens = 0;
    for (const message of messages) {
      if (typeof message.content === 'string') {
        // 粗略估算：4个字符约等于1个token
        totalTokens += Math.ceil(message.content.length / 4);
      } else if (Array.isArray(message.content)) {
        for (const part of message.content) {
          if (part.type === 'text' && part.text) {
            totalTokens += Math.ceil(part.text.length / 4);
          }
        }
      }
    }
    return totalTokens;
  }
}

/**
 * OpenAI 转换器实现
 */
class OpenAITransformer implements LLMSTransformer {
  async transformRequestIn(request: any, _sourceType: RequestType): Promise<UnifiedRequest> {
    return {
      model: request.model,
      messages: request.messages || [],
      maxTokens: request.max_tokens,
      temperature: request.temperature,
      topP: request.top_p,
      stream: request.stream || false,
      estimatedTokens: this.estimateTokens(request.messages || []),
      metadata: {
        originalRequest: request,
        sourceType: _sourceType
      }
    };
  }

  async transformRequestOut(request: UnifiedRequest, _targetType: ProviderType): Promise<any> {
    return {
      model: request.model,
      messages: request.messages,
      max_tokens: request.maxTokens,
      temperature: request.temperature,
      top_p: request.topP,
      stream: request.stream
    };
  }

  async transformResponseIn(response: any, _sourceType: ProviderType): Promise<UnifiedResponse> {
    return {
      id: response.id,
      model: response.model,
      choices: response.choices.map((choice: any) => ({
        index: choice.index,
        message: choice.message,
        finishReason: choice.finish_reason
      })),
      usage: response.usage,
      created: response.created,
      object: response.object
    };
  }

  async transformResponseOut(response: UnifiedResponse, _targetType: RequestType): Promise<any> {
    return {
      id: response.id,
      model: response.model,
      choices: response.choices.map(choice => ({
        index: choice.index,
        message: choice.message,
        finish_reason: choice.finishReason
      })),
      usage: response.usage,
      created: response.created,
      object: response.object
    };
  }

  private estimateTokens(messages: Message[]): number {
    let totalTokens = 0;
    for (const message of messages) {
      if (typeof message.content === 'string') {
        totalTokens += Math.ceil(message.content.length / 4);
      } else if (Array.isArray(message.content)) {
        for (const part of message.content) {
          if (part.type === 'text' && part.text) {
            totalTokens += Math.ceil(part.text.length / 4);
          }
        }
      }
    }
    return totalTokens;
  }
}

/**
 * Anthropic Claude 转换器实现
 */
class AnthropicTransformer implements LLMSTransformer {
  async transformRequestIn(request: any, _sourceType: RequestType): Promise<UnifiedRequest> {
    // Anthropic 格式转换
    const messages = request.messages || [];
    const systemMessage = messages.find((msg: Message) => msg.role === 'system');
    const userMessages = messages.filter((msg: Message) => msg.role !== 'system');

    return {
      model: request.model,
      messages: userMessages,
      maxTokens: request.max_tokens,
      temperature: request.temperature,
      topP: request.top_p,
      stream: request.stream || false,
      estimatedTokens: this.estimateTokens(messages),
      metadata: {
        originalRequest: request,
        sourceType: _sourceType,
        systemMessage: systemMessage?.content
      }
    };
  }

  async transformRequestOut(request: UnifiedRequest, _targetType: ProviderType): Promise<any> {
    const systemMessage = request.metadata?.systemMessage;
    const messages = request.messages;

    const anthropicRequest: any = {
      model: request.model,
      max_tokens: request.maxTokens || 4096,
      messages: messages.map(msg => ({
        role: msg.role,
        content: typeof msg.content === 'string' ? msg.content : this.convertContentParts(msg.content)
      }))
    };

    if (systemMessage) {
      anthropicRequest.system = typeof systemMessage === 'string' 
        ? systemMessage 
        : this.convertContentParts(systemMessage);
    }

    if (request.temperature !== undefined) {
      anthropicRequest.temperature = request.temperature;
    }

    if (request.topP !== undefined) {
      anthropicRequest.top_p = request.topP;
    }

    return anthropicRequest;
  }

  async transformResponseIn(response: any, _sourceType: ProviderType): Promise<UnifiedResponse> {
    // Anthropic 响应格式转换
    const choices = response.content.map((content: any, index: number) => ({
      index,
      message: {
        role: 'assistant',
        content: content.text || content
      },
      finishReason: response.stop_reason || 'stop'
    }));

    return {
      id: response.id || `resp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      model: response.model,
      choices,
      usage: {
        promptTokens: response.usage?.input_tokens || 0,
        completionTokens: response.usage?.output_tokens || 0,
        totalTokens: (response.usage?.input_tokens || 0) + (response.usage?.output_tokens || 0)
      },
      created: Math.floor(Date.now() / 1000),
      object: 'chat.completion'
    };
  }

  async transformResponseOut(response: UnifiedResponse, _targetType: RequestType): Promise<any> {
    // 转换为 Anthropic 格式
    return {
      id: response.id,
      model: response.model,
      content: response.choices.map(choice => choice.message.content),
      stop_reason: response.choices[0]?.finishReason || 'stop',
      usage: response.usage
    };
  }

  private estimateTokens(messages: Message[]): number {
    let totalTokens = 0;
    for (const message of messages) {
      if (typeof message.content === 'string') {
        totalTokens += Math.ceil(message.content.length / 4);
      } else if (Array.isArray(message.content)) {
        for (const part of message.content) {
          if (part.type === 'text' && part.text) {
            totalTokens += Math.ceil(part.text.length / 4);
          }
        }
      }
    }
    return totalTokens;
  }

  private convertContentParts(content: any[]): any {
    return content.map(part => {
      if (part.type === 'text') {
        return { type: 'text', text: part.text };
      } else if (part.type === 'image') {
        return {
          type: 'image',
          source: {
            type: 'base64',
            media_type: part.image?.mimeType || 'image/jpeg',
            data: part.image?.data
          }
        };
      }
      return part;
    });
  }
}

/**
 * Google Gemini 转换器实现
 */
class GeminiTransformer implements LLMSTransformer {
  async transformRequestIn(request: any, _sourceType: RequestType): Promise<UnifiedRequest> {
    // Gemini 格式转换
    const contents = request.contents || [];
    const messages = contents.map((content: any) => ({
      role: content.role || 'user',
      content: content.parts?.map((part: any) => {
        if (part.text) {
          return { type: 'text', text: part.text };
        } else if (part.inlineData) {
          return {
            type: 'image',
            image: {
              mimeType: part.inlineData.mimeType,
              data: part.inlineData.data
            }
          };
        }
        return part;
      }) || content.text || ''
    }));

    return {
      model: request.model,
      messages,
      maxTokens: request.generationConfig?.maxOutputTokens,
      temperature: request.generationConfig?.temperature,
      topP: request.generationConfig?.topP,
      stream: request.stream || false,
      estimatedTokens: this.estimateTokens(messages),
      metadata: {
        originalRequest: request,
        sourceType: _sourceType
      }
    };
  }

  async transformRequestOut(request: UnifiedRequest, _targetType: ProviderType): Promise<any> {
    const contents = request.messages.map(msg => ({
      role: msg.role,
      parts: typeof msg.content === 'string' 
        ? [{ text: msg.content }]
        : msg.content.map(part => {
            if (part.type === 'text') {
              return { text: part.text };
            } else if (part.type === 'image') {
              return {
                inlineData: {
                  mimeType: part.image?.mimeType || 'image/jpeg',
                  data: part.image?.data
                }
              };
            }
            return part;
          })
    }));

    const geminiRequest: any = {
      contents,
      generationConfig: {}
    };

    if (request.maxTokens) {
      geminiRequest.generationConfig.maxOutputTokens = request.maxTokens;
    }

    if (request.temperature !== undefined) {
      geminiRequest.generationConfig.temperature = request.temperature;
    }

    if (request.topP !== undefined) {
      geminiRequest.generationConfig.topP = request.topP;
    }

    return geminiRequest;
  }

  async transformResponseIn(response: any, _sourceType: ProviderType): Promise<UnifiedResponse> {
    // Gemini 响应格式转换
    const choices = response.candidates?.map((candidate: any, index: number) => ({
      index,
      message: {
        role: 'assistant',
        content: candidate.content?.parts?.map((part: any) => part.text).join('') || ''
      },
      finishReason: candidate.finishReason || 'stop'
    })) || [];

    return {
      id: response.id || `resp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      model: response.model,
      choices,
      usage: {
        promptTokens: response.usageMetadata?.promptTokenCount || 0,
        completionTokens: response.usageMetadata?.candidatesTokenCount || 0,
        totalTokens: (response.usageMetadata?.promptTokenCount || 0) + (response.usageMetadata?.candidatesTokenCount || 0)
      },
      created: Math.floor(Date.now() / 1000),
      object: 'chat.completion'
    };
  }

  async transformResponseOut(response: UnifiedResponse, _targetType: RequestType): Promise<any> {
    // 转换为 Gemini 格式
    return {
      id: response.id,
      model: response.model,
      candidates: response.choices.map(choice => ({
        content: {
          parts: [{ text: choice.message.content }]
        },
        finishReason: choice.finishReason
      })),
      usageMetadata: {
        promptTokenCount: response.usage.promptTokens,
        candidatesTokenCount: response.usage.completionTokens,
        totalTokenCount: response.usage.totalTokens
      }
    };
  }

  private estimateTokens(messages: Message[]): number {
    let totalTokens = 0;
    for (const message of messages) {
      if (typeof message.content === 'string') {
        totalTokens += Math.ceil(message.content.length / 4);
      } else if (Array.isArray(message.content)) {
        for (const part of message.content) {
          if (part.type === 'text' && part.text) {
            totalTokens += Math.ceil(part.text.length / 4);
          }
        }
      }
    }
    return totalTokens;
  }
}

export type { 
  LLMSTransformer, 
  TransformerRegistry
};

export { 
  DefaultTransformer,
  OpenAITransformer,
  AnthropicTransformer,
  GeminiTransformer
}; 