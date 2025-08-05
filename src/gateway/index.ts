import { Request, Response, NextFunction } from 'express';
import { 
  UnifiedRequest, 
  UnifiedResponse, 
  RequestType, 
  RequestLog,
  Provider,
  Model,
  APIKey
} from '../types';
import { AggregationService } from '../services/aggregation';
import { RoutingService } from '../services/routing';
import { RateLimitingService } from '../services/rate-limiting';
import { ProviderService } from '../services/provider';
import { ModelService } from '../services/model';
import { TransformService } from '../services/transform';
import { RequestHandler } from './request-handler';
import { ResponseHandler } from './response-handler';

export class APIGateway {
  private aggregationService: AggregationService;
  private routingService: RoutingService;
  private rateLimitingService: RateLimitingService;
  private providerService: ProviderService;
  private modelService: ModelService;
  private transformService: TransformService;
  private requestHandler: RequestHandler;
  private responseHandler: ResponseHandler;

  constructor() {
    this.aggregationService = new AggregationService();
    this.routingService = new RoutingService();
    this.rateLimitingService = new RateLimitingService();
    this.providerService = new ProviderService();
    this.modelService = new ModelService();
    this.transformService = new TransformService();
    this.requestHandler = new RequestHandler();
    this.responseHandler = new ResponseHandler();
  }

  /**
   * 主要的请求处理中间件
   */
  public async handleRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    const requestId = this.generateRequestId();
    const startTime = Date.now();

    try {
      // 1. 确定请求类型
      const requestType = this.determineRequestType(req);
      
      // 2. 使用 TransformService 转换请求为统一格式
      const unifiedRequest = await this.transformService.transformRequestIn(req.body, requestType);
      
      // 3. 查找聚合模型
      const aggregationModel = await this.aggregationService.getByName(unifiedRequest.model);
      if (!aggregationModel) {
        throw new Error(`Aggregation model '${unifiedRequest.model}' not found`);
      }

      // 4. 获取可用的模型-API密钥对
      const availablePairs = await this.routingService.getAvailablePairs(aggregationModel.id);
      if (!availablePairs.length) {
        throw new Error('No available model-API key pairs');
      }

      // 5. 检查速率限制
      for (const pair of availablePairs) {
        const canProceed = await this.rateLimitingService.checkRateLimit(
          pair.modelId, 
          pair.apiKeyId, 
          unifiedRequest.estimatedTokens || 1000
        );
        if (!canProceed) {
          continue;
        }

        // 6. 选择提供商和模型
        const model = await this.modelService.getById(pair.modelId);
        const provider = await this.providerService.getById(model!.providerId);
        const apiKey = await this.providerService.getApiKeyById(pair.apiKeyId);

        if (!model || !provider || !apiKey) {
          continue;
        }

        try {
          // 7. 使用 TransformService 转换请求为目标提供商格式
          const providerRequest = await this.transformService.transformRequestOut(
            unifiedRequest, 
            provider.type
          );

          // 8. 处理请求
          const response = await this.requestHandler.processRequest(
            providerRequest,
            provider,
            model,
            apiKey,
            requestType
          );

          // 9. 使用 TransformService 转换响应为统一格式
          const unifiedResponse = await this.transformService.transformResponseIn(
            response, 
            provider.type
          );

          // 10. 使用 TransformService 转换响应为目标格式
          const finalResponse = await this.transformService.transformResponseOut(
            unifiedResponse, 
            requestType
          );

          // 11. 记录日志
          await this.logRequest({
            requestId,
            timestamp: new Date(),
            requestType,
            aggregationModel: aggregationModel.name,
            selectedProvider: provider.name,
            processingTime: Date.now() - startTime,
            tokenCount: unifiedResponse.usage.totalTokens,
            status: 'success'
          });

          // 12. 返回响应
          res.json(finalResponse);
          return;

        } catch (error) {
          console.error(`Error with provider ${provider.name}:`, error);
          continue;
        }
      }

      // 如果所有提供商都失败了
      throw new Error('All available providers failed or are rate limited');

    } catch (error) {
      // 错误处理
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      await this.logRequest({
        requestId,
        timestamp: new Date(),
        requestType: this.determineRequestType(req),
        aggregationModel: req.body?.model || 'unknown',
        selectedProvider: 'none',
        processingTime: Date.now() - startTime,
        tokenCount: 0,
        status: 'error',
        errorMessage
      });

      res.status(500).json({
        error: {
          message: errorMessage,
          type: 'api_error',
          code: 'internal_error'
        }
      });
    }
  }

  /**
   * 确定请求类型
   */
  private determineRequestType(req: Request): RequestType {
    const userAgent = req.headers['user-agent']?.toLowerCase() || '';
    const contentType = req.headers['content-type'] || '';
    
    // 根据请求特征判断类型
    if (req.path.includes('/anthropic') || userAgent.includes('anthropic')) {
      return 'anthropic';
    }
    
    if (req.path.includes('/gemini') || userAgent.includes('gemini')) {
      return 'gemini';
    }
    
    // 默认为 OpenAI 格式
    return 'openai';
  }

  /**
   * 生成请求ID
   */
  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 记录请求日志
   */
  private async logRequest(log: RequestLog): Promise<void> {
    // 这里可以实现日志记录逻辑
    // 例如写入数据库、文件或发送到日志服务
    console.log('Request log:', JSON.stringify(log, null, 2));
  }
}

export * from './request-handler';
export * from './response-handler';