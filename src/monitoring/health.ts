import { HealthStatus } from '../types';
import { DatabaseManager } from '../database';
import axios from 'axios';

export interface HealthCheck {
  name: string;
  check(): Promise<boolean>;
  timeout?: number;
}

export interface MonitoringMetrics {
  uptime: number;
  memoryUsage: NodeJS.MemoryUsage;
  cpuUsage: number;
  requestCount: number;
  errorCount: number;
  activeConnections: number;
  responseTime: {
    avg: number;
    p95: number;
    p99: number;
  };
  providerHealth: Record<string, boolean>;
  databaseStatus: boolean;
  cacheStatus: boolean;
}

export class HealthMonitor {
  private checks: HealthCheck[] = [];
  private metrics: MonitoringMetrics;
  private startTime: number;
  private requestTimes: number[] = [];
  private requestCount = 0;
  private errorCount = 0;
  private activeConnections = 0;

  constructor() {
    this.startTime = Date.now();
    this.initializeMetrics();
    this.setupDefaultChecks();
    
    // 定期清理旧的响应时间数据
    setInterval(() => {
      this.cleanupResponseTimes();
    }, 60000); // 每分钟清理一次
  }

  /**
   * 初始化监控指标
   */
  private initializeMetrics(): void {
    this.metrics = {
      uptime: 0,
      memoryUsage: process.memoryUsage(),
      cpuUsage: 0,
      requestCount: 0,
      errorCount: 0,
      activeConnections: 0,
      responseTime: {
        avg: 0,
        p95: 0,
        p99: 0
      },
      providerHealth: {},
      databaseStatus: false,
      cacheStatus: false
    };
  }

  /**
   * 设置默认健康检查
   */
  private setupDefaultChecks(): void {
    // 数据库健康检查
    this.addCheck({
      name: 'database',
      timeout: 5000,
      async check(): Promise<boolean> {
        try {
          const db = new DatabaseManager();
          return await db.healthCheck();
        } catch {
          return false;
        }
      }
    });

    // 内存健康检查
    this.addCheck({
      name: 'memory',
      async check(): Promise<boolean> {
        const usage = process.memoryUsage();
        const maxMemory = 1024 * 1024 * 1024; // 1GB
        return usage.heapUsed < maxMemory;
      }
    });

    // 磁盘空间检查（简化版）
    this.addCheck({
      name: 'disk_space',
      async check(): Promise<boolean> {
        // 简化实现，实际应该检查磁盘空间
        return true;
      }
    });
  }

  /**
   * 添加健康检查
   */
  public addCheck(check: HealthCheck): void {
    this.checks.push(check);
  }

  /**
   * 移除健康检查
   */
  public removeCheck(name: string): void {
    this.checks = this.checks.filter(check => check.name !== name);
  }

  /**
   * 执行健康检查
   */
  public async getHealthStatus(): Promise<HealthStatus> {
    const services: Record<string, boolean> = {};
    let overallStatus: 'healthy' | 'unhealthy' | 'degraded' = 'healthy';
    let unhealthyCount = 0;

    // 执行所有健康检查
    for (const check of this.checks) {
      try {
        const timeout = check.timeout || 3000;
        const result = await Promise.race([
          check.check(),
          new Promise<boolean>((_, reject) => 
            setTimeout(() => reject(new Error('Timeout')), timeout)
          )
        ]);
        
        services[check.name] = result;
        if (!result) {
          unhealthyCount++;
        }
      } catch (error) {
        services[check.name] = false;
        unhealthyCount++;
        console.error(`Health check failed for ${check.name}:`, error);
      }
    }

    // 确定整体状态
    if (unhealthyCount === 0) {
      overallStatus = 'healthy';
    } else if (unhealthyCount < this.checks.length / 2) {
      overallStatus = 'degraded';
    } else {
      overallStatus = 'unhealthy';
    }

    return {
      status: overallStatus,
      services,
      timestamp: new Date()
    };
  }

  /**
   * 获取监控指标
   */
  public getMetrics(): MonitoringMetrics {
    this.updateMetrics();
    return { ...this.metrics };
  }

  /**
   * 更新监控指标
   */
  private updateMetrics(): void {
    this.metrics.uptime = Date.now() - this.startTime;
    this.metrics.memoryUsage = process.memoryUsage();
    this.metrics.cpuUsage = this.getCPUUsage();
    this.metrics.requestCount = this.requestCount;
    this.metrics.errorCount = this.errorCount;
    this.metrics.activeConnections = this.activeConnections;
    this.metrics.responseTime = this.calculateResponseTimeStats();
  }

  /**
   * 获取 CPU 使用率（简化版）
   */
  private getCPUUsage(): number {
    // 简化实现，实际应该使用更精确的CPU监控
    const usage = process.cpuUsage();
    return (usage.user + usage.system) / 1000000; // 转换为秒
  }

  /**
   * 计算响应时间统计
   */
  private calculateResponseTimeStats(): { avg: number; p95: number; p99: number } {
    if (this.requestTimes.length === 0) {
      return { avg: 0, p95: 0, p99: 0 };
    }

    const sorted = this.requestTimes.slice().sort((a, b) => a - b);
    const avg = sorted.reduce((sum, time) => sum + time, 0) / sorted.length;
    
    const p95Index = Math.floor(sorted.length * 0.95);
    const p99Index = Math.floor(sorted.length * 0.99);
    
    return {
      avg: Math.round(avg),
      p95: sorted[p95Index] || 0,
      p99: sorted[p99Index] || 0
    };
  }

  /**
   * 清理旧的响应时间数据
   */
  private cleanupResponseTimes(): void {
    // 只保留最近1000个请求的数据
    if (this.requestTimes.length > 1000) {
      this.requestTimes = this.requestTimes.slice(-1000);
    }
  }

  /**
   * 记录请求开始
   */
  public recordRequestStart(): string {
    this.activeConnections++;
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * 记录请求完成
   */
  public recordRequestEnd(requestId: string, startTime: number, isError: boolean = false): void {
    this.activeConnections = Math.max(0, this.activeConnections - 1);
    this.requestCount++;
    
    if (isError) {
      this.errorCount++;
    }

    const responseTime = Date.now() - startTime;
    this.requestTimes.push(responseTime);
  }

  /**
   * 检查提供商健康状态
   */
  public async checkProviderHealth(
    providerName: string, 
    healthCheckUrl: string
  ): Promise<boolean> {
    try {
      const response = await axios.get(healthCheckUrl, { 
        timeout: 5000,
        validateStatus: (status) => status >= 200 && status < 400
      });
      
      this.metrics.providerHealth[providerName] = true;
      return true;
    } catch (error) {
      console.error(`Provider health check failed for ${providerName}:`, error);
      this.metrics.providerHealth[providerName] = false;
      return false;
    }
  }

  /**
   * 设置数据库状态
   */
  public setDatabaseStatus(status: boolean): void {
    this.metrics.databaseStatus = status;
  }

  /**
   * 设置缓存状态
   */
  public setCacheStatus(status: boolean): void {
    this.metrics.cacheStatus = status;
  }

  /**
   * 获取简化的健康检查（用于负载均衡器）
   */
  public async getSimpleHealthCheck(): Promise<{ status: string; timestamp: string }> {
    const health = await this.getHealthStatus();
    return {
      status: health.status,
      timestamp: health.timestamp.toISOString()
    };
  }

  /**
   * 获取详细的监控报告
   */
  public async getDetailedReport(): Promise<{
    health: HealthStatus;
    metrics: MonitoringMetrics;
    system: {
      nodeVersion: string;
      platform: string;
      arch: string;
    };
  }> {
    const health = await this.getHealthStatus();
    const metrics = this.getMetrics();

    return {
      health,
      metrics,
      system: {
        nodeVersion: process.version,
        platform: process.platform,
        arch: process.arch
      }
    };
  }

  /**
   * 启动监控（定期更新指标）
   */
  public startMonitoring(intervalMs: number = 30000): void {
    setInterval(() => {
      this.updateMetrics();
    }, intervalMs);

    console.log(`Health monitoring started with ${intervalMs}ms interval`);
  }
}