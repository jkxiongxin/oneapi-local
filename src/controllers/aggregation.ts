import { Request, Response, NextFunction } from 'express';
import { AggregationService } from '../services/aggregation';
import { z } from 'zod';

export class AggregationController {
  private aggregationService: AggregationService;

  constructor() {
    this.aggregationService = new AggregationService();
  }

  /**
   * 获取所有聚合模型
   */
  public getAllAggregations = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { active } = req.query;
      const activeOnly = active === 'true';
      
      const aggregations = await this.aggregationService.getAllAggregations(activeOnly);
      
      res.json({
        success: true,
        data: aggregations,
        total: aggregations.length
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 根据名称获取聚合模型
   */
  public getAggregation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name } = req.params;
      
      if (!name) {
        res.status(400).json({
          success: false,
          error: 'Aggregation name is required'
        });
        return;
      }

      const aggregation = await this.aggregationService.getAggregation(name);
      
      if (!aggregation) {
        res.status(404).json({
          success: false,
          error: 'Aggregation not found'
        });
        return;
      }

      res.json({
        success: true,
        data: aggregation
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 创建新聚合模型
   */
  public createAggregation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const createAggregationSchema = z.object({
        name: z.string().min(1, 'Name is required'),
        routingStrategy: z.enum(['round_robin', 'priority']).default('round_robin'),
        modelApiKeyPairs: z.array(z.object({
          modelId: z.string().min(1, 'Model ID is required'),
          apiKeyId: z.string().min(1, 'API Key ID is required'),
          priority: z.number().int().default(0)
        })).optional().default([])
      });

      const validationResult = createAggregationSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const aggregationData = validationResult.data;
      const aggregation = await this.aggregationService.createAggregation(aggregationData);

      res.status(201).json({
        success: true,
        data: aggregation
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 更新聚合模型
   */
  public updateAggregation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name } = req.params;
      
      if (!name) {
        res.status(400).json({
          success: false,
          error: 'Aggregation name is required'
        });
        return;
      }

      const updateAggregationSchema = z.object({
        routingStrategy: z.enum(['round_robin', 'priority']).optional(),
        isActive: z.boolean().optional()
      });

      const validationResult = updateAggregationSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const updateData = validationResult.data;
      const aggregation = await this.aggregationService.updateAggregation(name, updateData);

      if (!aggregation) {
        res.status(404).json({
          success: false,
          error: 'Aggregation not found'
        });
        return;
      }

      res.json({
        success: true,
        data: aggregation
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 删除聚合模型
   */
  public deleteAggregation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name } = req.params;
      
      if (!name) {
        res.status(400).json({
          success: false,
          error: 'Aggregation name is required'
        });
        return;
      }

      await this.aggregationService.deleteAggregation(name);

      res.json({
        success: true,
        message: 'Aggregation deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 添加模型-API密钥对
   */
  public addModelApiKeyPair = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name } = req.params;
      
      if (!name) {
        res.status(400).json({
          success: false,
          error: 'Aggregation name is required'
        });
        return;
      }

      const addPairSchema = z.object({
        modelId: z.string().min(1, 'Model ID is required'),
        apiKeyId: z.string().min(1, 'API Key ID is required'),
        priority: z.number().int().default(0)
      });

      const validationResult = addPairSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const pairData = validationResult.data;
      const pair = await this.aggregationService.addModelApiKeyPair(name, pairData);

      res.status(201).json({
        success: true,
        data: pair
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 更新模型-API密钥对
   */
  public updateModelApiKeyPair = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name, pairId } = req.params;
      
      if (!name || !pairId) {
        res.status(400).json({
          success: false,
          error: 'Aggregation name and Pair ID are required'
        });
        return;
      }

      const updatePairSchema = z.object({
        modelId: z.string().min(1).optional(),
        apiKeyId: z.string().min(1).optional(),
        priority: z.number().int().optional()
      });

      const validationResult = updatePairSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const updateData = validationResult.data;
      const pair = await this.aggregationService.updateModelApiKeyPair(pairId, updateData);

      if (!pair) {
        res.status(404).json({
          success: false,
          error: 'Model-API Key pair not found'
        });
        return;
      }

      res.json({
        success: true,
        data: pair
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 删除模型-API密钥对
   */
  public removeModelApiKeyPair = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name, pairId } = req.params;
      
      if (!name || !pairId) {
        res.status(400).json({
          success: false,
          error: 'Aggregation name and Pair ID are required'
        });
        return;
      }

      await this.aggregationService.removeModelApiKeyPair(pairId);

      res.json({
        success: true,
        message: 'Model-API Key pair removed successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取聚合模型的可用对
   */
  public getAvailablePairs = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name } = req.params;
      const { active } = req.query;
      
      if (!name) {
        res.status(400).json({
          success: false,
          error: 'Aggregation name is required'
        });
        return;
      }

      const activeOnly = active === 'true';
      const pairs = await this.aggregationService.getAvailablePairs(name, activeOnly);

      res.json({
        success: true,
        data: pairs,
        total: pairs.length
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取聚合模型健康状态
   */
  public getAggregationHealth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name } = req.params;
      
      if (!name) {
        res.status(400).json({
          success: false,
          error: 'Aggregation name is required'
        });
        return;
      }

      const health = await this.aggregationService.getAggregationHealth(name);

      res.json({
        success: true,
        data: health
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 激活聚合模型
   */
  public activateAggregation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name } = req.params;
      
      if (!name) {
        res.status(400).json({
          success: false,
          error: 'Aggregation name is required'
        });
        return;
      }

      const aggregation = await this.aggregationService.activateAggregation(name);

      res.json({
        success: true,
        data: aggregation
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 停用聚合模型
   */
  public deactivateAggregation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name } = req.params;
      
      if (!name) {
        res.status(400).json({
          success: false,
          error: 'Aggregation name is required'
        });
        return;
      }

      const aggregation = await this.aggregationService.deactivateAggregation(name);

      res.json({
        success: true,
        data: aggregation
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取聚合模型统计信息
   */
  public getAggregationStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await this.aggregationService.getStats();

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 刷新聚合模型缓存
   */
  public refreshCache = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.aggregationService.refreshCache();

      res.json({
        success: true,
        message: 'Aggregation cache refreshed successfully'
      });
    } catch (error) {
      next(error);
    }
  };
}