import axios, { AxiosResponse } from 'axios';
import { 
  UnifiedRequest, 
  UnifiedResponse, 
  Provider, 
  Model, 
  APIKey, 
  RequestType 
} from '../types';

export class RequestHandler {
  
  /**
   * 处理请求 - 专注于 HTTP 请求处理，转换逻辑由 TransformService 处理
   */
  public async processRequest(
    providerRequest: any, // 已经是目标提供商格式的请求
    provider: Provider,
    model: Model,
    apiKey: APIKey,
    requestType: RequestType
  ): Promise<any> { // 返回原始响应，由 TransformService 处理转换
    
    // 构建请求配置
    const requestConfig = this.buildRequestConfig(provider, apiKey);
    
    try {
      // 发送请求
      const response = await axios.post(
        this.getEndpointUrl(provider, requestType),
        providerRequest,
        requestConfig
      );
      
      // 返回原始响应数据，让 TransformService 处理转换
      return response.data;
      
    } catch (error) {
      if (axios.isAxiosError(error)) {
        throw new Error(`Provider ${provider.name} request failed: ${error.response?.data?.error?.message || error.message}`);
      }
      throw error;
    }
  }

  /**
   * 构建请求配置
   */
  private buildRequestConfig(provider: Provider, apiKey: APIKey): any {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'User-Agent': 'OneAPI/1.0.0'
    };

    // 根据提供商类型设置认证头
    switch (provider.type) {
      case 'openai':
        headers['Authorization'] = `Bearer ${apiKey.keyHash}`;
        break;
      
      case 'anthropic':
        headers['x-api-key'] = apiKey.keyHash;
        headers['anthropic-version'] = '2023-06-01';
        break;
      
      case 'gemini':
        headers['x-goog-api-key'] = apiKey.keyHash;
        break;
      
      default:
        headers['Authorization'] = `Bearer ${apiKey.keyHash}`;
    }

    return {
      headers,
      timeout: 30000, // 30 秒超时
      validateStatus: (status: number) => status < 500 // 只对 5xx 错误抛出异常
    };
  }

  /**
   * 获取端点 URL
   */
  private getEndpointUrl(provider: Provider, requestType: RequestType): string {
    const baseUrl = provider.baseUrl || this.getDefaultBaseUrl(provider.type);
    
    switch (provider.type) {
      case 'openai':
        return `${baseUrl}/v1/chat/completions`;
      
      case 'anthropic':
        return `${baseUrl}/v1/messages`;
      
      case 'gemini':
        return `${baseUrl}/v1beta/models/${provider.name}:generateContent`;
      
      default:
        return `${baseUrl}/v1/chat/completions`;
    }
  }

  /**
   * 获取默认基础 URL
   */
  private getDefaultBaseUrl(providerType: string): string {
    switch (providerType) {
      case 'openai':
        return 'https://api.openai.com';
      
      case 'anthropic':
        return 'https://api.anthropic.com';
      
      case 'gemini':
        return 'https://generativelanguage.googleapis.com';
      
      default:
        return 'https://api.openai.com';
    }
  }
}