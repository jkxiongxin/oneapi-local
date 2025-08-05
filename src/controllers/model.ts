import { Request, Response, NextFunction } from 'express';
import { ModelService } from '../services/model';
import { z } from 'zod';

export class ModelController {
  private modelService: ModelService;

  constructor() {
    this.modelService = new ModelService();
  }

  /**
   * 获取所有模型
   */
  public getAllModels = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { active } = req.query;
      const activeOnly = active === 'true';
      
      const models = await this.modelService.getAllModels(activeOnly);
      
      res.json({
        success: true,
        data: models,
        total: models.length
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 根据ID获取模型
   */
  public getModel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Model ID is required'
        });
        return;
      }

      const model = await this.modelService.getModel(id);
      
      if (!model) {
        res.status(404).json({
          success: false,
          error: 'Model not found'
        });
        return;
      }

      res.json({
        success: true,
        data: model
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 创建新模型
   */
  public createModel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const createModelSchema = z.object({
        name: z.string().min(1, 'Name is required'),
        providerId: z.string().min(1, 'Provider ID is required'),
        contextSize: z.number().int().positive().default(4096),
        rateLimits: z.array(z.object({
          timeWindow: z.enum(['1min', '1hour', '1day', '1month']),
          requestLimit: z.number().int().positive().optional(),
          tokenLimit: z.number().int().positive().optional()
        })).optional().default([])
      });

      const validationResult = createModelSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const modelData = validationResult.data;
      const model = await this.modelService.createModel(modelData);

      res.status(201).json({
        success: true,
        data: model
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 更新模型
   */
  public updateModel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Model ID is required'
        });
        return;
      }

      const updateModelSchema = z.object({
        name: z.string().min(1).optional(),
        providerId: z.string().min(1).optional(),
        contextSize: z.number().int().positive().optional(),
        isActive: z.boolean().optional()
      });

      const validationResult = updateModelSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const updateData = validationResult.data;
      const model = await this.modelService.updateModel(id, updateData);

      if (!model) {
        res.status(404).json({
          success: false,
          error: 'Model not found'
        });
        return;
      }

      res.json({
        success: true,
        data: model
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 删除模型
   */
  public deleteModel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Model ID is required'
        });
        return;
      }

      await this.modelService.deleteModel(id);

      res.json({
        success: true,
        message: 'Model deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 根据提供商获取模型
   */
  public getModelsByProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { providerId } = req.params;
      const { active } = req.query;
      
      if (!providerId) {
        res.status(400).json({
          success: false,
          error: 'Provider ID is required'
        });
        return;
      }

      const activeOnly = active === 'true';
      const models = await this.modelService.getModelsByProvider(providerId, activeOnly);

      res.json({
        success: true,
        data: models,
        total: models.length
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取模型的频率限制
   */
  public getModelRateLimits = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Model ID is required'
        });
        return;
      }

      const rateLimits = await this.modelService.getModelRateLimits(id);

      res.json({
        success: true,
        data: rateLimits,
        total: rateLimits.length
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 创建模型频率限制
   */
  public createRateLimit = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Model ID is required'
        });
        return;
      }

      const createRateLimitSchema = z.object({
        timeWindow: z.enum(['1min', '1hour', '1day', '1month']),
        requestLimit: z.number().int().positive().optional(),
        tokenLimit: z.number().int().positive().optional()
      });

      const validationResult = createRateLimitSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const { timeWindow, requestLimit, tokenLimit } = validationResult.data;

      if (!requestLimit && !tokenLimit) {
        res.status(400).json({
          success: false,
          error: 'At least one limit (requestLimit or tokenLimit) must be specified'
        });
        return;
      }

      const rateLimit = await this.modelService.createRateLimit(id, {
        timeWindow,
        requestLimit,
        tokenLimit
      });

      res.status(201).json({
        success: true,
        data: rateLimit
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 更新模型频率限制
   */
  public updateRateLimit = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id, limitId } = req.params;
      
      if (!id || !limitId) {
        res.status(400).json({
          success: false,
          error: 'Model ID and Limit ID are required'
        });
        return;
      }

      const updateRateLimitSchema = z.object({
        timeWindow: z.enum(['1min', '1hour', '1day', '1month']).optional(),
        requestLimit: z.number().int().positive().optional(),
        tokenLimit: z.number().int().positive().optional()
      });

      const validationResult = updateRateLimitSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const updateData = validationResult.data;
      const rateLimit = await this.modelService.updateRateLimit(limitId, updateData);

      if (!rateLimit) {
        res.status(404).json({
          success: false,
          error: 'Rate limit not found'
        });
        return;
      }

      res.json({
        success: true,
        data: rateLimit
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 删除模型频率限制
   */
  public deleteRateLimit = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id, limitId } = req.params;
      
      if (!id || !limitId) {
        res.status(400).json({
          success: false,
          error: 'Model ID and Limit ID are required'
        });
        return;
      }

      await this.modelService.deleteRateLimit(limitId);

      res.json({
        success: true,
        message: 'Rate limit deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 激活模型
   */
  public activateModel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Model ID is required'
        });
        return;
      }

      const model = await this.modelService.activateModel(id);

      res.json({
        success: true,
        data: model
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 停用模型
   */
  public deactivateModel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Model ID is required'
        });
        return;
      }

      const model = await this.modelService.deactivateModel(id);

      res.json({
        success: true,
        data: model
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取模型统计信息
   */
  public getModelStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await this.modelService.getStats();

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 刷新模型缓存
   */
  public refreshCache = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.modelService.refreshCache();

      res.json({
        success: true,
        message: 'Model cache refreshed successfully'
      });
    } catch (error) {
      next(error);
    }
  };
}