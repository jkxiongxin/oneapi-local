import { Request, Response, NextFunction } from 'express';
import { ProviderService } from '../services/provider';
import { z } from 'zod';

export class ProviderController {
  private providerService: ProviderService;

  constructor() {
    this.providerService = new ProviderService();
  }

  /**
   * 获取所有提供商
   */
  public getAllProviders = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { active } = req.query;
      const activeOnly = active === 'true';
      
      const providers = await this.providerService.getAllProviders(activeOnly);
      
      res.json({
        success: true,
        data: providers,
        total: providers.length
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 根据ID获取提供商
   */
  public getProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Provider ID is required'
        });
        return;
      }

      const provider = await this.providerService.getProvider(id);
      
      if (!provider) {
        res.status(404).json({
          success: false,
          error: 'Provider not found'
        });
        return;
      }

      res.json({
        success: true,
        data: provider
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 创建新提供商
   */
  public createProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const createProviderSchema = z.object({
        name: z.string().min(1, 'Name is required'),
        type: z.enum(['openai', 'anthropic', 'gemini'], {
          errorMap: () => ({ message: 'Type must be one of: openai, anthropic, gemini' })
        }),
        baseUrl: z.string().url().optional()
      });

      const validationResult = createProviderSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const providerData = validationResult.data;
      const provider = await this.providerService.createProvider(providerData);

      res.status(201).json({
        success: true,
        data: provider
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 更新提供商
   */
  public updateProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Provider ID is required'
        });
        return;
      }

      const updateProviderSchema = z.object({
        name: z.string().min(1).optional(),
        type: z.enum(['openai', 'anthropic', 'gemini']).optional(),
        baseUrl: z.string().url().optional(),
        isActive: z.boolean().optional()
      });

      const validationResult = updateProviderSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        res.status(400).json({
          success: false,
          error: 'Validation failed',
          details: validationResult.error.errors
        });
        return;
      }

      const updateData = validationResult.data;
      const provider = await this.providerService.updateProvider(id, updateData);

      if (!provider) {
        res.status(404).json({
          success: false,
          error: 'Provider not found'
        });
        return;
      }

      res.json({
        success: true,
        data: provider
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 删除提供商
   */
  public deleteProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Provider ID is required'
        });
        return;
      }

      await this.providerService.deleteProvider(id);

      res.json({
        success: true,
        message: 'Provider deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 测试提供商连接
   */
  public testProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Provider ID is required'
        });
        return;
      }

      const result = await this.providerService.testProviderConnection(id);

      res.json({
        success: true,
        data: result
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 激活提供商
   */
  public activateProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Provider ID is required'
        });
        return;
      }

      const provider = await this.providerService.activateProvider(id);

      res.json({
        success: true,
        data: provider
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 停用提供商
   */
  public deactivateProvider = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Provider ID is required'
        });
        return;
      }

      const provider = await this.providerService.deactivateProvider(id);

      res.json({
        success: true,
        data: provider
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 获取提供商统计信息
   */
  public getProviderStats = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      
      if (!id) {
        res.status(400).json({
          success: false,
          error: 'Provider ID is required'
        });
        return;
      }

      const stats = await this.providerService.getStats();

      res.json({
        success: true,
        data: stats
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 按类型获取提供商
   */
  public getProvidersByType = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { type } = req.params;
      const { active } = req.query;
      
      if (!type || !['openai', 'anthropic', 'gemini'].includes(type)) {
        res.status(400).json({
          success: false,
          error: 'Valid provider type is required (openai, anthropic, gemini)'
        });
        return;
      }

      const activeOnly = active === 'true';
      const providers = await this.providerService.getProvidersByType(type as any, activeOnly);

      res.json({
        success: true,
        data: providers,
        total: providers.length
      });
    } catch (error) {
      next(error);
    }
  };

  /**
   * 刷新提供商缓存
   */
  public refreshCache = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.providerService.refreshCache();

      res.json({
        success: true,
        message: 'Provider cache refreshed successfully'
      });
    } catch (error) {
      next(error);
    }
  };
}