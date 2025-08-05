import { Request, Response, NextFunction } from 'express';
import { RateLimitingService } from '../services/rate-limiting';
import { z } from 'zod';

export class UsageController {
  private rateLimitingService: RateLimitingService;

  constructor() {
    this.rateLimitingService = new RateLimitingService();
  }

  /**
   * 获取系统使用概览统计
   */
  public getOverviewStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await this.rateLimitingService.getStats();

      res.json({
        success: true,
        data: {
          overview: stats,
          timestamp: new Date().toISOString()
        }
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取详细使用报告
   */
  public getDetailedUsage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { modelId, apiKeyId } = req.params;
      
      if (!modelId || !apiKeyId) {
        res.status(400).json({
          success: false,
          error: 'Model ID and API Key ID are required'
        });
        return;
      }

      const detailedUsage = await this.rateLimitingService.getDetailedUsage(modelId, apiKeyId);

      res.json({
        success: true,
        data: detailedUsage
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取当前使用量
   */
  public getCurrentUsage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { modelId, apiKeyId } = req.params;
      
      if (!modelId || !apiKeyId) {
        res.status(400).json({
          success: false,
          error: 'Model ID and API Key ID are required'
        });
        return;
      }

      const currentUsage = await this.rateLimitingService.getCurrentUsage(modelId, apiKeyId);

      res.json({
        success: true,
        data: currentUsage
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取使用历史
   */
  public getUsageHistory = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { modelId, apiKeyId } = req.params;
      const { timeWindow, limit } = req.query;
      
      if (!modelId || !apiKeyId) {
        res.status(400).json({
          success: false,
          error: 'Model ID and API Key ID are required'
        });
        return;
      }

      const querySchema = z.object({
        timeWindow: z.enum(['1min', '1hour', '1day', '1month']).optional(),
        limit: z.coerce.number().int().positive().max(1000).default(100)
      });

      const validationResult = querySchema.safeParse({ timeWindow, limit });
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Invalid query parameters',
          details: validationResult.error.errors
        });
        return;
      }

      const { timeWindow: validTimeWindow, limit: validLimit } = validationResult.data;
      
      const usageHistory = await this.rateLimitingService.getUsageHistory(
        modelId, 
        apiKeyId, 
        validTimeWindow, 
        validLimit
      );

      res.json({
        success: true,
        data: usageHistory,
        total: usageHistory.length
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 重置使用量
   */
  public resetUsage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { modelId, apiKeyId } = req.params;
      
      if (!modelId || !apiKeyId) {
        res.status(400).json({
          success: false,
          error: 'Model ID and API Key ID are required'
        });
        return;
      }

      const resetUsageSchema = z.object({
        timeWindow: z.enum(['1min', '1hour', '1day', '1month']).optional()
      });

      const validationResult = resetUsageSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const { timeWindow } = validationResult.data;
      
      await this.rateLimitingService.resetUsage(modelId, apiKeyId, timeWindow);

      res.json({
        success: true,
        message: 'Usage reset successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取使用量趋势分析
   */
  public getUsageTrends = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { timeRange, granularity } = req.query;
      
      const trendsSchema = z.object({
        timeRange: z.object({
          start: z.string().datetime(),
          end: z.string().datetime()
        }).optional(),
        granularity: z.enum(['hour', 'day', 'week', 'month']).default('day')
      });

      const timeRangeData = timeRange ? JSON.parse(timeRange as string) : undefined;
      const validationResult = trendsSchema.safeParse({ timeRange: timeRangeData, granularity });
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Invalid query parameters',
          details: validationResult.error.errors
        });
        return;
      }

      // 模拟获取趋势数据，实际实现需要从数据库聚合数据
      const trends = {
        timeRange: validationResult.data.timeRange || {
          start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          end: new Date().toISOString()
        },
        granularity: validationResult.data.granularity,
        data: [] // 这里需要实现实际的数据聚合逻辑
      };

      res.json({
        success: true,
        data: trends
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取热门模型统计
   */
  public getPopularModels = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { limit, timeWindow } = req.query;
      
      const popularModelsSchema = z.object({
        limit: z.coerce.number().int().positive().max(100).default(10),
        timeWindow: z.enum(['1hour', '1day', '1week', '1month']).default('1day')
      });

      const validationResult = popularModelsSchema.safeParse({ limit, timeWindow });
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Invalid query parameters',
          details: validationResult.error.errors
        });
        return;
      }

      // 模拟热门模型数据，实际实现需要从使用统计中聚合
      const popularModels = {
        timeWindow: validationResult.data.timeWindow,
        models: [] // 这里需要实现实际的热门模型统计逻辑
      };

      res.json({
        success: true,
        data: popularModels
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 同步使用数据到数据库
   */
  public syncToDatabase = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const syncResult = await this.rateLimitingService.syncToDatabase();

      res.json({
        success: true,
        data: syncResult,
        message: 'Usage data synchronized to database successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 清理过期使用记录
   */
  public cleanupExpiredRecords = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cleanupSchema = z.object({
        maxAge: z.coerce.number().int().positive().default(30 * 24 * 60 * 60 * 1000) // 30 days default
      });

      const validationResult = cleanupSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const { maxAge } = validationResult.data;
      const cleanupResult = await this.rateLimitingService.cleanupExpiredRecords(maxAge);

      res.json({
        success: true,
        data: cleanupResult,
        message: 'Expired usage records cleaned up successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 导出使用数据
   */
  public exportUsageData = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const exportSchema = z.object({
        format: z.enum(['json', 'csv']).default('json'),
        dateRange: z.object({
          start: z.string().datetime(),
          end: z.string().datetime()
        }).optional(),
        filters: z.object({
          modelIds: z.array(z.string()).optional(),
          apiKeyIds: z.array(z.string()).optional(),
          providerIds: z.array(z.string()).optional()
        }).optional()
      });

      const validationResult = exportSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const { format, dateRange, filters } = validationResult.data;

      // 模拟导出功能，实际实现需要从数据库查询并格式化数据
      const exportData = {
        format,
        dateRange,
        filters,
        exportedAt: new Date().toISOString(),
        data: [] // 这里需要实现实际的数据导出逻辑
      };

      if (format === 'csv') {
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename="usage_data.csv"');
        // 实际应该返回 CSV 格式的数据
        res.send('CSV data would be here');
      } else {
        res.json({
          success: true,
          data: exportData
        });
      }
    } catch (error) {
      next(error);
    }
  };
}