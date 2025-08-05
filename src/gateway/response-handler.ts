import { UnifiedResponse, RequestType } from '../types';

export class ResponseHandler {
  
  /**
   * 处理统一响应
   */
  public async processResponse(
    response: UnifiedResponse, 
    requestType: RequestType
  ): Promise<UnifiedResponse> {
    
    // 验证响应
    this.validateResponse(response);
    
    // 后处理响应
    const processedResponse = this.postProcessResponse(response);
    
    // 根据请求类型格式化响应
    return this.formatResponseForRequestType(processedResponse, requestType);
  }

  /**
   * 验证响应格式
   */
  private validateResponse(response: UnifiedResponse): void {
    if (!response.id) {
      throw new Error('Response missing required field: id');
    }
    
    if (!response.model) {
      throw new Error('Response missing required field: model');
    }
    
    if (!Array.isArray(response.choices) || response.choices.length === 0) {
      throw new Error('Response missing valid choices array');
    }
    
    if (!response.usage) {
      throw new Error('Response missing usage information');
    }
    
    // 验证每个选择
    for (const choice of response.choices) {
      if (choice.index === undefined) {
        throw new Error('Choice missing index');
      }
      
      if (!choice.message) {
        throw new Error('Choice missing message');
      }
      
      if (!choice.message.role) {
        throw new Error('Choice message missing role');
      }
      
      if (choice.message.content === undefined) {
        throw new Error('Choice message missing content');
      }
    }
    
    // 验证使用情况
    const usage = response.usage;
    if (typeof usage.promptTokens !== 'number' || usage.promptTokens < 0) {
      throw new Error('Invalid prompt tokens count');
    }
    
    if (typeof usage.completionTokens !== 'number' || usage.completionTokens < 0) {
      throw new Error('Invalid completion tokens count');
    }
    
    if (typeof usage.totalTokens !== 'number' || usage.totalTokens < 0) {
      throw new Error('Invalid total tokens count');
    }
  }

  /**
   * 后处理响应
   */
  private postProcessResponse(response: UnifiedResponse): UnifiedResponse {
    const processedResponse = { ...response };
    
    // 清理和标准化内容
    processedResponse.choices = response.choices.map(choice => ({
      ...choice,
      message: {
        ...choice.message,
        content: this.cleanContent(choice.message.content)
      }
    }));
    
    // 确保使用情况数据一致性
    const usage = processedResponse.usage;
    if (usage.totalTokens !== usage.promptTokens + usage.completionTokens) {
      console.warn('Usage token counts inconsistent, recalculating total');
      usage.totalTokens = usage.promptTokens + usage.completionTokens;
    }
    
    // 添加时间戳（如果没有）
    if (!processedResponse.created) {
      processedResponse.created = Math.floor(Date.now() / 1000);
    }
    
    // 确保对象类型正确
    if (!processedResponse.object) {
      processedResponse.object = 'chat.completion';
    }
    
    return processedResponse;
  }

  /**
   * 清理内容
   */
  private cleanContent(content: string | any[]): string | any[] {
    if (typeof content === 'string') {
      // 清理字符串内容
      return content
        .trim()
        // 移除多余的空白字符
        .replace(/\s+/g, ' ')
        // 移除可能的控制字符
        .replace(/[\u0000-\u001F\u007F]/g, '');
    }
    
    if (Array.isArray(content)) {
      // 处理多模态内容
      return content.map(part => {
        if (part.type === 'text' && part.text) {
          return {
            ...part,
            text: this.cleanContent(part.text) as string
          };
        }
        return part;
      });
    }
    
    return content;
  }

  /**
   * 根据请求类型格式化响应
   */
  private formatResponseForRequestType(
    response: UnifiedResponse, 
    requestType: RequestType
  ): UnifiedResponse {
    
    switch (requestType) {
      case 'openai':
        return this.formatForOpenAI(response);
      
      case 'anthropic':
        return this.formatForAnthropic(response);
      
      case 'gemini':
        return this.formatForGemini(response);
      
      default:
        return response;
    }
  }

  /**
   * 格式化为 OpenAI 兼容响应
   */
  private formatForOpenAI(response: UnifiedResponse): UnifiedResponse {
    return {
      ...response,
      choices: response.choices.map(choice => ({
        ...choice,
        finish_reason: choice.finishReason,
        finishReason: undefined
      })),
      usage: {
        prompt_tokens: response.usage.promptTokens,
        completion_tokens: response.usage.completionTokens,
        total_tokens: response.usage.totalTokens,
        promptTokens: undefined,
        completionTokens: undefined,
        totalTokens: undefined
      }
    };
  }

  /**
   * 格式化为 Anthropic 兼容响应
   */
  private formatForAnthropic(response: UnifiedResponse): any {
    const choice = response.choices[0];
    
    return {
      id: response.id,
      type: 'message',
      role: 'assistant',
      content: [{
        type: 'text',
        text: typeof choice.message.content === 'string' 
          ? choice.message.content 
          : JSON.stringify(choice.message.content)
      }],
      model: response.model,
      stop_reason: choice.finishReason || 'end_turn',
      stop_sequence: null,
      usage: {
        input_tokens: response.usage.promptTokens,
        output_tokens: response.usage.completionTokens
      }
    };
  }

  /**
   * 格式化为 Gemini 兼容响应
   */
  private formatForGemini(response: UnifiedResponse): any {
    const choice = response.choices[0];
    
    return {
      candidates: [{
        content: {
          parts: [{
            text: typeof choice.message.content === 'string' 
              ? choice.message.content 
              : JSON.stringify(choice.message.content)
          }],
          role: 'model'
        },
        finishReason: this.mapFinishReasonForGemini(choice.finishReason),
        index: choice.index,
        safetyRatings: []
      }],
      usageMetadata: {
        promptTokenCount: response.usage.promptTokens,
        candidatesTokenCount: response.usage.completionTokens,
        totalTokenCount: response.usage.totalTokens
      }
    };
  }

  /**
   * 映射结束原因为 Gemini 格式
   */
  private mapFinishReasonForGemini(finishReason: string | null): string {
    switch (finishReason) {
      case 'stop':
        return 'STOP';
      case 'length':
        return 'MAX_TOKENS';
      case 'content_filter':
        return 'SAFETY';
      default:
        return 'STOP';
    }
  }

  /**
   * 处理流式响应
   */
  public async processStreamResponse(
    response: any,
    requestType: RequestType,
    onChunk: (chunk: string) => void,
    onComplete: (finalResponse: UnifiedResponse) => void,
    onError: (error: Error) => void
  ): Promise<void> {
    try {
      let accumulatedContent = '';
      let totalTokens = 0;
      let promptTokens = 0;
      let completionTokens = 0;

      // 处理流式数据
      response.data.on('data', (chunk: Buffer) => {
        const lines = chunk.toString().split('\n');
        
        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            
            if (data === '[DONE]') {
              // 流结束
              const finalResponse: UnifiedResponse = {
                id: `stream_${Date.now()}`,
                model: 'unknown',
                choices: [{
                  index: 0,
                  message: {
                    role: 'assistant',
                    content: accumulatedContent
                  },
                  finishReason: 'stop'
                }],
                usage: {
                  promptTokens,
                  completionTokens,
                  totalTokens: promptTokens + completionTokens
                },
                created: Math.floor(Date.now() / 1000),
                object: 'chat.completion'
              };
              
              onComplete(finalResponse);
              return;
            }
            
            try {
              const parsed = JSON.parse(data);
              const delta = parsed.choices?.[0]?.delta;
              
              if (delta?.content) {
                accumulatedContent += delta.content;
                onChunk(delta.content);
              }
              
              // 更新 token 计数
              if (parsed.usage) {
                promptTokens = parsed.usage.prompt_tokens || promptTokens;
                completionTokens = parsed.usage.completion_tokens || completionTokens;
                totalTokens = parsed.usage.total_tokens || totalTokens;
              }
              
            } catch (parseError) {
              // 忽略解析错误，继续处理下一行
              console.warn('Failed to parse stream chunk:', parseError);
            }
          }
        }
      });

      response.data.on('error', (error: Error) => {
        onError(error);
      });

    } catch (error) {
      onError(error instanceof Error ? error : new Error('Unknown stream error'));
    }
  }
}