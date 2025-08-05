import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { APIGateway } from './gateway';
import { errorHandler } from './middleware/error-handler';
import { authMiddleware } from './middleware/auth';
import { loggingMiddleware } from './middleware/logging';
import { ConfigOptions } from './types';
import {
  ProviderController,
  ModelController,
  APIKeyController,
  AggregationController,
  UsageController,
  HealthController,
  ConfigController
} from './controllers';

export class OneAPIServer {
  private app: express.Application;
  private apiGateway: APIGateway;
  private config: ConfigOptions;
  
  // 控制器实例
  private providerController: ProviderController;
  private modelController: ModelController;
  private apiKeyController: APIKeyController;
  private aggregationController: AggregationController;
  private usageController: UsageController;
  private healthController: HealthController;
  private configController: ConfigController;

  constructor(config: ConfigOptions) {
    this.config = config;
    this.app = express();
    this.apiGateway = new APIGateway();
    
    // 初始化控制器
    this.providerController = new ProviderController();
    this.modelController = new ModelController();
    this.apiKeyController = new APIKeyController();
    this.aggregationController = new AggregationController();
    this.usageController = new UsageController();
    this.healthController = new HealthController();
    this.configController = new ConfigController();
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  /**
   * 设置中间件
   */
  private setupMiddleware(): void {
    // CORS
    this.app.use(cors({
      origin: true,
      credentials: true
    }));

    // JSON 解析
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // 全局速率限制
    const limiter = rateLimit({
      windowMs: 15 * 60 * 1000, // 15 分钟
      max: 1000, // 每个 IP 最多 1000 次请求
      message: {
        error: {
          message: 'Too many requests from this IP',
          type: 'rate_limit_exceeded',
          code: 'rate_limit'
        }
      }
    });
    this.app.use(limiter);

    // 日志中间件
    this.app.use(loggingMiddleware);

    // 认证中间件（用于某些端点）
    this.app.use('/v1', authMiddleware);
  }

  /**
   * 设置路由
   */
  private setupRoutes(): void {
    // 健康检查路由
    this.setupHealthRoutes();

    // API 路由
    this.setupAPIRoutes();

    // 管理路由
    this.setupAdminRoutes();

    // 404 处理
    this.app.use('*', (req, res) => {
      res.status(404).json({
        error: {
          message: 'Endpoint not found',
          type: 'not_found',
          code: 'endpoint_not_found'
        }
      });
    });
  }

  /**
   * 设置健康检查路由
   */
  private setupHealthRoutes(): void {
    this.app.get('/health', this.healthController.getHealthOverview);
    this.app.get('/health/liveness', this.healthController.getLiveness);
    this.app.get('/health/readiness', this.healthController.getReadiness);
    this.app.get('/health/database', this.healthController.getDatabaseHealth);
    this.app.get('/health/services', this.healthController.getServicesHealth);
    this.app.get('/health/memory', this.healthController.getMemoryHealth);
    this.app.get('/health/external-apis', this.healthController.getExternalAPIsHealth);
    this.app.get('/system/info', this.healthController.getSystemInfo);
    this.app.get('/system/metrics', this.healthController.getPerformanceMetrics);
  }

  /**
   * 设置 API 路由
   */
  private setupAPIRoutes(): void {
    // OpenAI 兼容端点
    this.app.post('/v1/chat/completions', 
      this.apiGateway.handleRequest.bind(this.apiGateway)
    );

    // Anthropic 兼容端点
    this.app.post('/v1/messages', 
      this.apiGateway.handleRequest.bind(this.apiGateway)
    );

    // 通用端点
    this.app.post('/v1/completions', 
      this.apiGateway.handleRequest.bind(this.apiGateway)
    );

    // 模型列表端点
    this.app.get('/v1/models', async (req, res) => {
      try {
        // 返回可用的聚合模型列表
        const models = [
          {
            id: 'gpt-3.5-turbo',
            object: 'model',
            created: Math.floor(Date.now() / 1000),
            owned_by: 'oneapi'
          },
          {
            id: 'gpt-4',
            object: 'model',
            created: Math.floor(Date.now() / 1000),
            owned_by: 'oneapi'
          },
          {
            id: 'claude-3-sonnet',
            object: 'model',
            created: Math.floor(Date.now() / 1000),
            owned_by: 'oneapi'
          }
        ];

        res.json({
          object: 'list',
          data: models
        });
      } catch (error) {
        res.status(500).json({
          error: {
            message: 'Failed to fetch models',
            type: 'api_error'
          }
        });
      }
    });
  }

  /**
   * 设置管理路由
   */
  private setupAdminRoutes(): void {
    const adminRouter = express.Router();

    // 系统配置管理
    adminRouter.get('/config', this.configController.getSystemConfig);
    adminRouter.put('/config', this.configController.updateSystemConfig);
    adminRouter.get('/config/template', this.configController.getConfigTemplate);
    adminRouter.post('/config/validate', this.configController.validateConfig);
    adminRouter.post('/config/reset', this.configController.resetToDefaults);
    adminRouter.get('/config/env', this.configController.getEnvironmentVariables);
    adminRouter.get('/config/app-info', this.configController.getApplicationInfo);

    // 提供商管理
    adminRouter.get('/providers', this.providerController.getAllProviders);
    adminRouter.post('/providers', this.providerController.createProvider);
    adminRouter.get('/providers/type/:type', this.providerController.getProvidersByType);
    adminRouter.get('/providers/:id', this.providerController.getProvider);
    adminRouter.put('/providers/:id', this.providerController.updateProvider);
    adminRouter.delete('/providers/:id', this.providerController.deleteProvider);
    adminRouter.post('/providers/:id/test', this.providerController.testProvider);
    adminRouter.post('/providers/:id/activate', this.providerController.activateProvider);
    adminRouter.post('/providers/:id/deactivate', this.providerController.deactivateProvider);
    adminRouter.get('/providers/:id/stats', this.providerController.getProviderStats);
    adminRouter.post('/providers/cache/refresh', this.providerController.refreshCache);

    // 模型管理
    adminRouter.get('/models', this.modelController.getAllModels);
    adminRouter.post('/models', this.modelController.createModel);
    adminRouter.get('/models/provider/:providerId', this.modelController.getModelsByProvider);
    adminRouter.get('/models/:id', this.modelController.getModel);
    adminRouter.put('/models/:id', this.modelController.updateModel);
    adminRouter.delete('/models/:id', this.modelController.deleteModel);
    adminRouter.post('/models/:id/activate', this.modelController.activateModel);
    adminRouter.post('/models/:id/deactivate', this.modelController.deactivateModel);
    adminRouter.get('/models/:id/rate-limits', this.modelController.getModelRateLimits);
    adminRouter.post('/models/:id/rate-limits', this.modelController.createRateLimit);
    adminRouter.put('/models/:id/rate-limits/:limitId', this.modelController.updateRateLimit);
    adminRouter.delete('/models/:id/rate-limits/:limitId', this.modelController.deleteRateLimit);
    adminRouter.get('/models/stats', this.modelController.getModelStats);
    adminRouter.post('/models/cache/refresh', this.modelController.refreshCache);

    // API密钥管理
    adminRouter.get('/apikeys', this.apiKeyController.getAllAPIKeys);
    adminRouter.post('/apikeys', this.apiKeyController.createAPIKey);
    adminRouter.get('/apikeys/provider/:providerId', this.apiKeyController.getAPIKeysByProvider);
    adminRouter.get('/apikeys/:id', this.apiKeyController.getAPIKey);
    adminRouter.put('/apikeys/:id', this.apiKeyController.updateAPIKey);
    adminRouter.delete('/apikeys/:id', this.apiKeyController.deleteAPIKey);
    adminRouter.post('/apikeys/:id/test', this.apiKeyController.testAPIKey);
    adminRouter.post('/apikeys/:id/rotate', this.apiKeyController.rotateAPIKey);
    adminRouter.post('/apikeys/:id/activate', this.apiKeyController.activateAPIKey);
    adminRouter.post('/apikeys/:id/deactivate', this.apiKeyController.deactivateAPIKey);
    adminRouter.get('/apikeys/:id/usage', this.apiKeyController.getUsageStats);
    adminRouter.post('/apikeys/validate', this.apiKeyController.validateAPIKey);
    adminRouter.get('/apikeys/stats', this.apiKeyController.getAPIKeyStats);
    adminRouter.post('/apikeys/cache/refresh', this.apiKeyController.refreshCache);

    // 聚合模型管理
    adminRouter.get('/aggregations', this.aggregationController.getAllAggregations);
    adminRouter.post('/aggregations', this.aggregationController.createAggregation);
    adminRouter.get('/aggregations/:name', this.aggregationController.getAggregation);
    adminRouter.put('/aggregations/:name', this.aggregationController.updateAggregation);
    adminRouter.delete('/aggregations/:name', this.aggregationController.deleteAggregation);
    adminRouter.post('/aggregations/:name/activate', this.aggregationController.activateAggregation);
    adminRouter.post('/aggregations/:name/deactivate', this.aggregationController.deactivateAggregation);
    adminRouter.get('/aggregations/:name/pairs', this.aggregationController.getAvailablePairs);
    adminRouter.post('/aggregations/:name/pairs', this.aggregationController.addModelApiKeyPair);
    adminRouter.put('/aggregations/:name/pairs/:pairId', this.aggregationController.updateModelApiKeyPair);
    adminRouter.delete('/aggregations/:name/pairs/:pairId', this.aggregationController.removeModelApiKeyPair);
    adminRouter.get('/aggregations/:name/health', this.aggregationController.getAggregationHealth);
    adminRouter.get('/aggregations/stats', this.aggregationController.getAggregationStats);
    adminRouter.post('/aggregations/cache/refresh', this.aggregationController.refreshCache);

    // 使用统计管理
    adminRouter.get('/usage/overview', this.usageController.getOverviewStats);
    adminRouter.get('/usage/:modelId/:apiKeyId', this.usageController.getDetailedUsage);
    adminRouter.get('/usage/:modelId/:apiKeyId/current', this.usageController.getCurrentUsage);
    adminRouter.get('/usage/:modelId/:apiKeyId/history', this.usageController.getUsageHistory);
    adminRouter.post('/usage/:modelId/:apiKeyId/reset', this.usageController.resetUsage);
    adminRouter.get('/usage/trends', this.usageController.getUsageTrends);
    adminRouter.get('/usage/popular-models', this.usageController.getPopularModels);
    adminRouter.post('/usage/sync', this.usageController.syncToDatabase);
    adminRouter.post('/usage/cleanup', this.usageController.cleanupExpiredRecords);
    adminRouter.post('/usage/export', this.usageController.exportUsageData);

    this.app.use('/api', adminRouter);
  }

  /**
   * 设置错误处理
   */
  private setupErrorHandling(): void {
    this.app.use(errorHandler);
  }

  /**
   * 启动服务器
   */
  public async start(): Promise<void> {
    const { port, host } = this.config.server;
    
    return new Promise((resolve, reject) => {
      const server = this.app.listen(port, host, () => {
        console.log(`OneAPI Server started on ${host}:${port}`);
        resolve();
      });

      server.on('error', (error) => {
        console.error('Failed to start server:', error);
        reject(error);
      });
    });
  }

  /**
   * 获取 Express 应用实例
   */
  public getApp(): express.Application {
    return this.app;
  }
}