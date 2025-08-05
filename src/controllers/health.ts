import { Request, Response, NextFunction } from 'express';
import { DatabaseManager } from '../database';
import { ProviderService } from '../services/provider';
import { ModelService } from '../services/model';
import { APIKeyService } from '../services/apikey';
import { AggregationService } from '../services/aggregation';
import { RateLimitingService } from '../services/rate-limiting';

export class HealthController {
  private dbManager: DatabaseManager;
  private providerService: ProviderService;
  private modelService: ModelService;
  private apiKeyService: APIKeyService;
  private aggregationService: AggregationService;
  private rateLimitingService: RateLimitingService;

  constructor() {
    this.dbManager = new DatabaseManager();
    this.providerService = new ProviderService();
    this.modelService = new ModelService();
    this.apiKeyService = new APIKeyService();
    this.aggregationService = new AggregationService();
    this.rateLimitingService = new RateLimitingService();
  }

  /**
   * 系统健康检查总览
   */
  public getHealthOverview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const healthChecks = await Promise.allSettled([
        this.checkDatabaseHealth(),
        this.checkServicesHealth(),
        this.checkMemoryHealth(),
        this.checkExternalAPIsHealth()
      ]);

      const results = {
        database: healthChecks[0].status === 'fulfilled' ? healthChecks[0].value : { status: 'error', error: (healthChecks[0] as PromiseRejectedResult).reason },
        services: healthChecks[1].status === 'fulfilled' ? healthChecks[1].value : { status: 'error', error: (healthChecks[1] as PromiseRejectedResult).reason },
        memory: healthChecks[2].status === 'fulfilled' ? healthChecks[2].value : { status: 'error', error: (healthChecks[2] as PromiseRejectedResult).reason },
        externalAPIs: healthChecks[3].status === 'fulfilled' ? healthChecks[3].value : { status: 'error', error: (healthChecks[3] as PromiseRejectedResult).reason }
      };

      const overallStatus = Object.values(results).every(result => result.status === 'healthy') ? 'healthy' : 'unhealthy';

      res.json({
        success: true,
        data: {
          status: overallStatus,
          timestamp: new Date().toISOString(),
          version: '1.0.0',
          uptime: process.uptime(),
          checks: results
        }
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 数据库健康检查
   */
  public getDatabaseHealth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const healthCheck = await this.checkDatabaseHealth();

      res.json({
        success: true,
        data: healthCheck
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 服务健康检查
   */
  public getServicesHealth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const healthCheck = await this.checkServicesHealth();

      res.json({
        success: true,
        data: healthCheck
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 内存使用健康检查
   */
  public getMemoryHealth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const healthCheck = await this.checkMemoryHealth();

      res.json({
        success: true,
        data: healthCheck
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 外部API健康检查
   */
  public getExternalAPIsHealth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const healthCheck = await this.checkExternalAPIsHealth();

      res.json({
        success: true,
        data: healthCheck
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 系统信息
   */
  public getSystemInfo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const systemInfo = {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        cpu: process.cpuUsage(),
        pid: process.pid,
        environment: process.env.NODE_ENV || 'development',
        timestamp: new Date().toISOString()
      };

      res.json({
        success: true,
        data: systemInfo
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 性能指标
   */
  public getPerformanceMetrics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const metrics = {
        memory: process.memoryUsage(),
        cpu: process.cpuUsage(),
        uptime: process.uptime(),
        eventLoopDelay: this.measureEventLoopDelay(),
        gc: this.getGCStats(),
        activeHandles: (process as any)._getActiveHandles().length,
        activeRequests: (process as any)._getActiveRequests().length,
        timestamp: new Date().toISOString()
      };

      res.json({
        success: true,
        data: metrics
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 存活检查 (Liveness Probe)
   */
  public getLiveness = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.json({
        success: true,
        data: {
          status: 'alive',
          timestamp: new Date().toISOString(),
          uptime: process.uptime()
        }
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 就绪检查 (Readiness Probe)
   */
  public getReadiness = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const isReady = await this.checkReadiness();

      if (isReady) {
        res.json({
          success: true,
          data: {
            status: 'ready',
            timestamp: new Date().toISOString()
          }
        });
      } else {
        res.status(503).json({
          success: false,
          data: {
            status: 'not_ready',
            timestamp: new Date().toISOString()
          }
        });
      }
    } catch (error) {
      next(error);
    }
  };

  // 私有方法实现各种健康检查

  private async checkDatabaseHealth(): Promise<any> {
    try {
      // 检查数据库连接和基本查询
      const testQuery = 'SELECT 1';
      await this.dbManager.query(testQuery);

      // 检查表结构
      const tables = await this.dbManager.query(`
        SELECT name FROM sqlite_master 
        WHERE type='table' AND name NOT LIKE 'sqlite_%'
      `);

      return {
        status: 'healthy',
        connection: 'connected',
        tables: tables.length,
        lastCheck: new Date().toISOString()
      };
    } catch (error: any) {
      return {
        status: 'error',
        connection: 'disconnected',
        error: error.message,
        lastCheck: new Date().toISOString()
      };
    }
  }

  private async checkServicesHealth(): Promise<any> {
    try {
      const services = {
        provider: { status: 'unknown', error: null },
        model: { status: 'unknown', error: null },
        apiKey: { status: 'unknown', error: null },
        aggregation: { status: 'unknown', error: null },
        rateLimiting: { status: 'unknown', error: null }
      };

      // 测试各个服务的基本功能
      try {
        await this.providerService.getAllProviders(false);
        services.provider.status = 'healthy';
      } catch (error: any) {
        services.provider.status = 'error';
        services.provider.error = error.message;
      }

      try {
        await this.modelService.getAllModels(false);
        services.model.status = 'healthy';
      } catch (error: any) {
        services.model.status = 'error';
        services.model.error = error.message;
      }

      try {
        await this.apiKeyService.getAllAPIKeys(false);
        services.apiKey.status = 'healthy';
      } catch (error: any) {
        services.apiKey.status = 'error';
        services.apiKey.error = error.message;
      }

      try {
        await this.aggregationService.getAllAggregations(false);
        services.aggregation.status = 'healthy';
      } catch (error: any) {
        services.aggregation.status = 'error';
        services.aggregation.error = error.message;
      }

      try {
        await this.rateLimitingService.getStats();
        services.rateLimiting.status = 'healthy';
      } catch (error: any) {
        services.rateLimiting.status = 'error';
        services.rateLimiting.error = error.message;
      }

      const healthyServices = Object.values(services).filter(s => s.status === 'healthy').length;
      const totalServices = Object.keys(services).length;

      return {
        status: healthyServices === totalServices ? 'healthy' : 'degraded',
        services,
        summary: `${healthyServices}/${totalServices} services healthy`,
        lastCheck: new Date().toISOString()
      };
    } catch (error: any) {
      return {
        status: 'error',
        error: error.message,
        lastCheck: new Date().toISOString()
      };
    }
  }

  private async checkMemoryHealth(): Promise<any> {
    try {
      const memoryUsage = process.memoryUsage();
      const totalMemoryMB = memoryUsage.heapTotal / 1024 / 1024;
      const usedMemoryMB = memoryUsage.heapUsed / 1024 / 1024;
      const memoryUsagePercent = (usedMemoryMB / totalMemoryMB) * 100;

      const status = memoryUsagePercent > 90 ? 'critical' : 
                   memoryUsagePercent > 75 ? 'warning' : 'healthy';

      return {
        status,
        usage: {
          total: Math.round(totalMemoryMB),
          used: Math.round(usedMemoryMB),
          free: Math.round(totalMemoryMB - usedMemoryMB),
          percentage: Math.round(memoryUsagePercent)
        },
        raw: memoryUsage,
        lastCheck: new Date().toISOString()
      };
    } catch (error: any) {
      return {
        status: 'error',
        error: error.message,
        lastCheck: new Date().toISOString()
      };
    }
  }

  private async checkExternalAPIsHealth(): Promise<any> => {
    try {
      const providers = await this.providerService.getAllProviders(true);
      const apiHealthChecks: any = {};

      for (const provider of providers) {
        try {
          const result = await this.providerService.testProviderConnection(provider.id);
          apiHealthChecks[provider.name] = {
            status: result.success ? 'healthy' : 'error',
            response: result,
            provider: provider.type
          };
        } catch (error: any) {
          apiHealthChecks[provider.name] = {
            status: 'error',
            error: error.message,
            provider: provider.type
          };
        }
      }

      const healthyAPIs = Object.values(apiHealthChecks).filter((api: any) => api.status === 'healthy').length;
      const totalAPIs = Object.keys(apiHealthChecks).length;

      return {
        status: healthyAPIs === totalAPIs ? 'healthy' : 
               healthyAPIs === 0 ? 'critical' : 'degraded',
        apis: apiHealthChecks,
        summary: `${healthyAPIs}/${totalAPIs} APIs healthy`,
        lastCheck: new Date().toISOString()
      };
    } catch (error: any) {
      return {
        status: 'error',
        error: error.message,
        lastCheck: new Date().toISOString()
      };
    }
  }

  private async checkReadiness(): Promise<boolean> {
    try {
      // 检查数据库连接
      await this.dbManager.query('SELECT 1');
      
      // 检查关键服务
      await this.providerService.getAllProviders(false);
      
      return true;
    } catch (error) {
      return false;
    }
  }

  private measureEventLoopDelay(): number {
    const start = process.hrtime.bigint();
    return setImmediate(() => {
      const delay = process.hrtime.bigint() - start;
      return Number(delay) / 1000000; // Convert to milliseconds
    }) as any;
  }

  private getGCStats(): any {
    // 简化的GC统计，实际实现可能需要更复杂的监控
    return {
      collections: 0,
      time: 0,
      note: 'GC stats require performance hooks implementation'
    };
  }
}