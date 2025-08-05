import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';

export class ConfigController {
  /**
   * 获取系统配置
   */
  public getSystemConfig = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const config = {
        server: {
          port: process.env.PORT || 3000,
          host: process.env.HOST || '0.0.0.0',
          nodeEnv: process.env.NODE_ENV || 'development'
        },
        database: {
          path: process.env.DATABASE_PATH || './data/oneapi.db',
          connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT || '5000'),
          queryTimeout: parseInt(process.env.DB_QUERY_TIMEOUT || '10000')
        },
        cache: {
          cleanupInterval: parseInt(process.env.CACHE_CLEANUP_INTERVAL || '300000'), // 5 minutes
          defaultTtl: parseInt(process.env.CACHE_DEFAULT_TTL || '600000'), // 10 minutes
          maxSize: parseInt(process.env.CACHE_MAX_SIZE || '1000')
        },
        rateLimiting: {
          syncInterval: parseInt(process.env.RATE_LIMIT_SYNC_INTERVAL || '60000'), // 1 minute
          cleanupInterval: parseInt(process.env.RATE_LIMIT_CLEANUP_INTERVAL || '3600000'), // 1 hour
          defaultWindow: process.env.RATE_LIMIT_DEFAULT_WINDOW || '1hour'
        },
        logging: {
          level: process.env.LOG_LEVEL || 'info',
          enableRequestLogging: process.env.ENABLE_REQUEST_LOGGING === 'true',
          enableErrorLogging: process.env.ENABLE_ERROR_LOGGING !== 'false'
        },
        security: {
          enableAuth: process.env.ENABLE_AUTH === 'true',
          jwtSecret: process.env.JWT_SECRET ? '***masked***' : null,
          apiKeyHeader: process.env.API_KEY_HEADER || 'x-api-key'
        },
        features: {
          enableHealthCheck: process.env.ENABLE_HEALTH_CHECK !== 'false',
          enableMetrics: process.env.ENABLE_METRICS === 'true',
          enableSwaggerDocs: process.env.ENABLE_SWAGGER_DOCS === 'true'
        }
      };

      res.json({
        success: true,
        data: config
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 更新系统配置
   */
  public updateSystemConfig = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const updateConfigSchema = z.object({
        cache: z.object({
          cleanupInterval: z.number().int().positive().optional(),
          defaultTtl: z.number().int().positive().optional(),
          maxSize: z.number().int().positive().optional()
        }).optional(),
        rateLimiting: z.object({
          syncInterval: z.number().int().positive().optional(),
          cleanupInterval: z.number().int().positive().optional(),
          defaultWindow: z.enum(['1min', '1hour', '1day', '1month']).optional()
        }).optional(),
        logging: z.object({
          level: z.enum(['error', 'warn', 'info', 'debug']).optional(),
          enableRequestLogging: z.boolean().optional(),
          enableErrorLogging: z.boolean().optional()
        }).optional(),
        features: z.object({
          enableHealthCheck: z.boolean().optional(),
          enableMetrics: z.boolean().optional(),
          enableSwaggerDocs: z.boolean().optional()
        }).optional()
      });

      const validationResult = updateConfigSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      // 注意：这里只是演示，实际的配置更新需要更复杂的逻辑
      // 包括验证配置的有效性、重启相关服务等
      
      res.json({
        success: true,
        message: 'Configuration update request received',
        note: 'Some configuration changes may require server restart to take effect',
        data: validationResult.data
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取环境变量
   */
  public getEnvironmentVariables = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // 过滤敏感信息
      const sensitiveKeys = ['jwt_secret', 'api_key', 'password', 'secret', 'token', 'auth'];
      
      const envVars = Object.entries(process.env)
        .filter(([key]) => !sensitiveKeys.some(sensitive => key.toLowerCase().includes(sensitive)))
        .reduce((acc, [key, value]) => {
          acc[key] = value || '';
          return acc;
        }, {} as Record<string, string>);

      res.json({
        success: true,
        data: {
          environment: process.env.NODE_ENV || 'development',
          variables: envVars,
          totalCount: Object.keys(process.env).length,
          filteredCount: Object.keys(envVars).length
        }
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取应用信息
   */
  public getApplicationInfo = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const packageJson = require('../../package.json');
      
      const appInfo = {
        name: packageJson.name || 'OneAPI',
        version: packageJson.version || '1.0.0',
        description: packageJson.description || 'OneAPI 聚合模型转发工具',
        author: packageJson.author || 'OneAPI Team',
        license: packageJson.license || 'MIT',
        homepage: packageJson.homepage,
        repository: packageJson.repository,
        bugs: packageJson.bugs,
        keywords: packageJson.keywords || [],
        engines: packageJson.engines || {},
        dependencies: Object.keys(packageJson.dependencies || {}),
        devDependencies: Object.keys(packageJson.devDependencies || {}),
        scripts: Object.keys(packageJson.scripts || {}),
        startTime: new Date().toISOString(),
        uptime: process.uptime(),
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch,
        pid: process.pid
      };

      res.json({
        success: true,
        data: appInfo
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取默认配置模板
   */
  public getConfigTemplate = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const configTemplate = {
        server: {
          port: 3000,
          host: '0.0.0.0',
          corsOrigin: ['http://localhost:3000', 'http://localhost:5173'],
          rateLimitWindowMs: 900000, // 15 minutes
          rateLimitMaxRequests: 1000
        },
        database: {
          path: './data/oneapi.db',
          connectionTimeout: 5000,
          queryTimeout: 10000,
          enableWAL: true,
          enableForeignKeys: true
        },
        cache: {
          cleanupInterval: 300000, // 5 minutes
          defaultTtl: 600000, // 10 minutes
          maxSize: 1000,
          enableMetrics: true
        },
        rateLimiting: {
          syncInterval: 60000, // 1 minute
          cleanupInterval: 3600000, // 1 hour
          defaultWindow: '1hour',
          enableDistributed: false
        },
        logging: {
          level: 'info',
          enableRequestLogging: true,
          enableErrorLogging: true,
          enablePerformanceLogging: false,
          logFormat: 'combined',
          logDirectory: './logs'
        },
        security: {
          enableAuth: false,
          jwtExpiresIn: '24h',
          apiKeyHeader: 'x-api-key',
          enableIPWhitelist: false,
          ipWhitelist: []
        },
        features: {
          enableHealthCheck: true,
          enableMetrics: false,
          enableSwaggerDocs: true,
          enableRequestTracing: false,
          enableCaching: true
        },
        monitoring: {
          enableHealthEndpoint: true,
          enableMetricsEndpoint: false,
          healthCheckInterval: 30000, // 30 seconds
          metricsRetentionPeriod: 86400000 // 24 hours
        }
      };

      res.json({
        success: true,
        data: configTemplate,
        note: 'This is a template configuration. Modify according to your needs.'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 验证配置
   */
  public validateConfig = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const configSchema = z.object({
        server: z.object({
          port: z.number().int().min(1).max(65535),
          host: z.string().min(1),
          corsOrigin: z.array(z.string().url()).optional(),
          rateLimitWindowMs: z.number().int().positive(),
          rateLimitMaxRequests: z.number().int().positive()
        }),
        database: z.object({
          path: z.string().min(1),
          connectionTimeout: z.number().int().positive(),
          queryTimeout: z.number().int().positive(),
          enableWAL: z.boolean().optional(),
          enableForeignKeys: z.boolean().optional()
        }),
        cache: z.object({
          cleanupInterval: z.number().int().positive(),
          defaultTtl: z.number().int().positive(),
          maxSize: z.number().int().positive(),
          enableMetrics: z.boolean().optional()
        }),
        rateLimiting: z.object({
          syncInterval: z.number().int().positive(),
          cleanupInterval: z.number().int().positive(),
          defaultWindow: z.enum(['1min', '1hour', '1day', '1month']),
          enableDistributed: z.boolean().optional()
        }),
        logging: z.object({
          level: z.enum(['error', 'warn', 'info', 'debug']),
          enableRequestLogging: z.boolean(),
          enableErrorLogging: z.boolean(),
          enablePerformanceLogging: z.boolean().optional(),
          logFormat: z.string().optional(),
          logDirectory: z.string().optional()
        }).optional(),
        security: z.object({
          enableAuth: z.boolean(),
          jwtExpiresIn: z.string().optional(),
          apiKeyHeader: z.string(),
          enableIPWhitelist: z.boolean().optional(),
          ipWhitelist: z.array(z.string()).optional()
        }).optional(),
        features: z.object({
          enableHealthCheck: z.boolean(),
          enableMetrics: z.boolean(),
          enableSwaggerDocs: z.boolean(),
          enableRequestTracing: z.boolean().optional(),
          enableCaching: z.boolean()
        }).optional(),
        monitoring: z.object({
          enableHealthEndpoint: z.boolean(),
          enableMetricsEndpoint: z.boolean(),
          healthCheckInterval: z.number().int().positive(),
          metricsRetentionPeriod: z.number().int().positive()
        }).optional()
      });

      const validationResult = configSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Configuration validation failed',
          details: validationResult.error.errors,
          valid: false
        });
        return;
      }

      res.json({
        success: true,
        data: {
          valid: true,
          message: 'Configuration is valid',
          config: validationResult.data
        }
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 重置配置到默认值
   */
  public resetToDefaults = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      res.json({
        success: true,
        message: 'Configuration reset request received',
        note: 'This endpoint would reset configuration to defaults. Implementation depends on configuration storage mechanism.',
        warning: 'Server restart may be required for changes to take effect'
      });
    } catch (error) {
      next(error);
    }
  };
}