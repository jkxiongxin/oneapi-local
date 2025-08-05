import { Request, Response, NextFunction } from 'express';
import { HealthMonitor } from './health';

// 创建健康监控实例
const healthMonitor = new HealthMonitor();

// 扩展 Request 接口来包含监控数据
declare global {
  namespace Express {
    interface Request {
      monitoringData?: {
        requestId: string;
        startTime: number;
      };
    }
  }
}

export class MonitoringMiddleware {
  private healthMonitor: HealthMonitor;

  constructor(healthMonitor: HealthMonitor) {
    this.healthMonitor = healthMonitor;
  }

  /**
   * 请求监控中间件
   */
  public requestMonitoring() {
    return (req: Request, res: Response, next: NextFunction): void => {
      const startTime = Date.now();
      const requestId = this.healthMonitor.recordRequestStart();

      // 添加监控数据到请求对象
      req.monitoringData = {
        requestId,
        startTime
      };

      // 监听响应完成
      const originalEnd = res.end;
      res.end = function(this: Response, ...args: any[]): Response {
        // 记录请求完成
        const isError = res.statusCode >= 400;
        healthMonitor.recordRequestEnd(requestId, startTime, isError);

        // 调用原始的 end 方法
        return originalEnd.apply(this, args);
      };

      next();
    };
  }

  /**
   * 错误监控中间件
   */
  public errorMonitoring() {
    return (error: Error, req: Request, res: Response, next: NextFunction): void => {
      // 记录错误
      if (req.monitoringData) {
        this.healthMonitor.recordRequestEnd(
          req.monitoringData.requestId,
          req.monitoringData.startTime,
          true
        );
      }

      // 传递错误到下一个中间件
      next(error);
    };
  }
}

export * from './health';