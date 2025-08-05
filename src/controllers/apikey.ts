import { Request, Response, NextFunction } from 'express';
import { APIKeyService } from '../services/apikey';
import { z } from 'zod';

export class APIKeyController {
  private apiKeyService: APIKeyService;

  constructor() {
    this.apiKeyService = new APIKeyService();
  }

  /**
   * 获取所有API密钥
   */
  public getAllAPIKeys = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { active } = req.query;
      const activeOnly = active === 'true';
      
      const apiKeys = await this.apiKeyService.getAllAPIKeys(activeOnly);
      
      res.json({
        success: true,
        data: apiKeys,
        total: apiKeys.length
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 根据ID获取API密钥
   */
  public getAPIKey = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'API Key ID is required'
        });
        return;
      }

      const apiKey = await this.apiKeyService.getAPIKey(id);
      
      if (!apiKey) {
        res.status(404).json({
          success: false,
          error: 'API Key not found'
        });
        return;
      }

      res.json({
        success: true,
        data: apiKey
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 创建新API密钥
   */
  public createAPIKey = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const createAPIKeySchema = z.object({
        name: z.string().min(1, 'Name is required'),
        key: z.string().min(1, 'API Key is required'),
        providerId: z.string().min(1, 'Provider ID is required')
      });

      const validationResult = createAPIKeySchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const apiKeyData = validationResult.data;
      const apiKey = await this.apiKeyService.createAPIKey(apiKeyData);

      res.status(201).json({
        success: true,
        data: apiKey
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 更新API密钥
   */
  public updateAPIKey = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'API Key ID is required'
        });
        return;
      }

      const updateAPIKeySchema = z.object({
        name: z.string().min(1).optional(),
        key: z.string().min(1).optional(),
        providerId: z.string().min(1).optional(),
        isActive: z.boolean().optional()
      });

      const validationResult = updateAPIKeySchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const updateData = validationResult.data;
      const apiKey = await this.apiKeyService.updateAPIKey(id, updateData);

      if (!apiKey) {
        res.status(404).json({
          success: false,
          error: 'API Key not found'
        });
        return;
      }

      res.json({
        success: true,
        data: apiKey
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 删除API密钥
   */
  public deleteAPIKey = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'API Key ID is required'
        });
        return;
      }

      await this.apiKeyService.deleteAPIKey(id);

      res.json({
        success: true,
        message: 'API Key deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 根据提供商获取API密钥
   */
  public getAPIKeysByProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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
      const apiKeys = await this.apiKeyService.getAPIKeysByProvider(providerId, activeOnly);

      res.json({
        success: true,
        data: apiKeys,
        total: apiKeys.length
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 测试API密钥
   */
  public testAPIKey = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'API Key ID is required'
        });
        return;
      }

      const result = await this.apiKeyService.testAPIKey(id);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 轮换API密钥
   */
  public rotateAPIKey = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'API Key ID is required'
        });
        return;
      }

      const rotateAPIKeySchema = z.object({
        newKey: z.string().min(1, 'New API Key is required')
      });

      const validationResult = rotateAPIKeySchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const { newKey } = validationResult.data;
      const apiKey = await this.apiKeyService.rotateAPIKey(id, newKey);

      res.json({
        success: true,
        data: apiKey
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 激活API密钥
   */
  public activateAPIKey = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'API Key ID is required'
        });
        return;
      }

      const apiKey = await this.apiKeyService.activateAPIKey(id);

      res.json({
        success: true,
        data: apiKey
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 停用API密钥
   */
  public deactivateAPIKey = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'API Key ID is required'
        });
        return;
      }

      const apiKey = await this.apiKeyService.deactivateAPIKey(id);

      res.json({
        success: true,
        data: apiKey
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取API密钥使用统计
   */
  public getUsageStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { timeRange } = req.query;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'API Key ID is required'
        });
        return;
      }

      const timeRangeSchema = z.object({
        start: z.string().datetime().optional(),
        end: z.string().datetime().optional(),
        window: z.enum(['1min', '1hour', '1day', '1month']).optional()
      });

      const timeRangeData = timeRange ? JSON.parse(timeRange as string) : {};
      const validationResult = timeRangeSchema.safeParse(timeRangeData);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Invalid time range format',
          details: validationResult.error.errors
        });
        return;
      }

      const usageStats = await this.apiKeyService.getUsageStats(id, validationResult.data);

      res.json({
        success: true,
        data: usageStats
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取API密钥统计信息
   */
  public getAPIKeyStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await this.apiKeyService.getStats();

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 验证API密钥
   */
  public validateAPIKey = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validateAPIKeySchema = z.object({
        key: z.string().min(1, 'API Key is required')
      });

      const validationResult = validateAPIKeySchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const { key } = validationResult.data;
      const isValid = await this.apiKeyService.validateAPIKey(key);

      res.json({
        success: true,
        data: {
          valid: isValid
        }
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 刷新API密钥缓存
   */
  public refreshCache = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.apiKeyService.refreshCache();

      res.json({
        success: true,
        message: 'API Key cache refreshed successfully'
      });
    } catch (error) {
      next(error);
    }
  };
}