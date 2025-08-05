import { ConfigOptions } from '../types';
import fs from 'fs/promises';
import path from 'path';

export interface ConfigSource {
  name: string;
  load(): Promise<Partial<ConfigOptions>>;
  save?(config: Partial<ConfigOptions>): Promise<void>;
}

export class ConfigManager {
  private sources: ConfigSource[] = [];
  private config: ConfigOptions;
  private watchers: ((config: ConfigOptions) => void)[] = [];

  constructor(defaultConfig: ConfigOptions) {
    this.config = { ...defaultConfig };
  }

  /**
   * 添加配置源
   */
  public addSource(source: ConfigSource): void {
    this.sources.push(source);
  }

  /**
   * 加载配置
   */
  public async load(): Promise<ConfigOptions> {
    let mergedConfig = { ...this.config };

    // 按顺序加载所有配置源
    for (const source of this.sources) {
      try {
        const sourceConfig = await source.load();
        mergedConfig = this.mergeConfig(mergedConfig, sourceConfig);
        console.log(`Loaded configuration from: ${source.name}`);
      } catch (error) {
        console.warn(`Failed to load configuration from ${source.name}:`, error);
      }
    }

    this.config = mergedConfig;
    this.notifyWatchers();
    
    return this.config;
  }

  /**
   * 保存配置
   */
  public async save(configUpdate: Partial<ConfigOptions>): Promise<void> {
    // 更新内存中的配置
    this.config = this.mergeConfig(this.config, configUpdate);

    // 尝试保存到支持保存的配置源
    for (const source of this.sources) {
      if (source.save) {
        try {
          await source.save(configUpdate);
          console.log(`Saved configuration to: ${source.name}`);
        } catch (error) {
          console.error(`Failed to save configuration to ${source.name}:`, error);
        }
      }
    }

    this.notifyWatchers();
  }

  /**
   * 获取当前配置
   */
  public getConfig(): ConfigOptions {
    return { ...this.config };
  }

  /**
   * 获取配置值
   */
  public get<K extends keyof ConfigOptions>(key: K): ConfigOptions[K] {
    return this.config[key];
  }

  /**
   * 设置配置值
   */
  public async set<K extends keyof ConfigOptions>(
    key: K, 
    value: ConfigOptions[K]
  ): Promise<void> {
    await this.save({ [key]: value } as Partial<ConfigOptions>);
  }

  /**
   * 监听配置变化
   */
  public onChange(callback: (config: ConfigOptions) => void): void {
    this.watchers.push(callback);
  }

  /**
   * 移除配置监听器
   */
  public removeChangeListener(callback: (config: ConfigOptions) => void): void {
    const index = this.watchers.indexOf(callback);
    if (index > -1) {
      this.watchers.splice(index, 1);
    }
  }

  /**
   * 合并配置对象
   */
  private mergeConfig(
    base: ConfigOptions, 
    update: Partial<ConfigOptions>
  ): ConfigOptions {
    const merged = { ...base };

    for (const [key, value] of Object.entries(update)) {
      if (value !== undefined) {
        if (typeof value === 'object' && !Array.isArray(value) && value !== null) {
          // 深度合并对象
          merged[key as keyof ConfigOptions] = {
            ...merged[key as keyof ConfigOptions] as any,
            ...value
          };
        } else {
          // 直接赋值
          merged[key as keyof ConfigOptions] = value as any;
        }
      }
    }

    return merged;
  }

  /**
   * 通知配置变化监听器
   */
  private notifyWatchers(): void {
    for (const watcher of this.watchers) {
      try {
        watcher(this.config);
      } catch (error) {
        console.error('Error in config change watcher:', error);
      }
    }
  }

  /**
   * 验证配置
   */
  public validateConfig(config: Partial<ConfigOptions>): string[] {
    const errors: string[] = [];

    if (config.server) {
      if (config.server.port && (config.server.port < 1 || config.server.port > 65535)) {
        errors.push('Server port must be between 1 and 65535');
      }

      if (config.server.host && typeof config.server.host !== 'string') {
        errors.push('Server host must be a string');
      }
    }

    if (config.database) {
      if (config.database.path && typeof config.database.path !== 'string') {
        errors.push('Database path must be a string');
      }
    }

    if (config.cache) {
      if (config.cache.cleanupInterval && config.cache.cleanupInterval < 1000) {
        errors.push('Cache cleanup interval must be at least 1000ms');
      }

      if (config.cache.defaultTtl && config.cache.defaultTtl < 1000) {
        errors.push('Cache default TTL must be at least 1000ms');
      }
    }

    if (config.rateLimiting) {
      if (config.rateLimiting.syncInterval && config.rateLimiting.syncInterval < 1000) {
        errors.push('Rate limiting sync interval must be at least 1000ms');
      }
    }

    return errors;
  }
}

/**
 * 文件配置源
 */
export class FileConfigSource implements ConfigSource {
  public name: string;
  private filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
    this.name = `file:${filePath}`;
  }

  async load(): Promise<Partial<ConfigOptions>> {
    try {
      const content = await fs.readFile(this.filePath, 'utf-8');
      return JSON.parse(content);
    } catch (error) {
      if ((error as any).code === 'ENOENT') {
        // 文件不存在，返回空配置
        return {};
      }
      throw error;
    }
  }

  async save(config: Partial<ConfigOptions>): Promise<void> {
    // 确保目录存在
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });

    // 读取现有配置
    let existingConfig = {};
    try {
      const content = await fs.readFile(this.filePath, 'utf-8');
      existingConfig = JSON.parse(content);
    } catch (error) {
      // 忽略读取错误，使用空配置
    }

    // 合并配置
    const mergedConfig = { ...existingConfig, ...config };

    // 写入文件
    await fs.writeFile(
      this.filePath, 
      JSON.stringify(mergedConfig, null, 2), 
      'utf-8'
    );
  }
}

/**
 * 环境变量配置源
 */
export class EnvironmentConfigSource implements ConfigSource {
  public name = 'environment';

  async load(): Promise<Partial<ConfigOptions>> {
    const config: Partial<ConfigOptions> = {};

    // 数据库配置
    if (process.env.DB_PATH) {
      config.database = { path: process.env.DB_PATH };
    }

    // 服务器配置
    if (process.env.PORT || process.env.HOST) {
      config.server = {};
      if (process.env.PORT) {
        config.server.port = parseInt(process.env.PORT);
      }
      if (process.env.HOST) {
        config.server.host = process.env.HOST;
      }
    }

    // 缓存配置
    if (process.env.CACHE_CLEANUP_INTERVAL || process.env.CACHE_DEFAULT_TTL) {
      config.cache = {};
      if (process.env.CACHE_CLEANUP_INTERVAL) {
        config.cache.cleanupInterval = parseInt(process.env.CACHE_CLEANUP_INTERVAL);
      }
      if (process.env.CACHE_DEFAULT_TTL) {
        config.cache.defaultTtl = parseInt(process.env.CACHE_DEFAULT_TTL);
      }
    }

    // 速率限制配置
    if (process.env.RATE_LIMIT_SYNC_INTERVAL) {
      config.rateLimiting = {
        syncInterval: parseInt(process.env.RATE_LIMIT_SYNC_INTERVAL)
      };
    }

    return config;
  }
}

/**
 * 命令行参数配置源
 */
export class ArgumentsConfigSource implements ConfigSource {
  public name = 'arguments';
  private args: string[];

  constructor(args: string[] = process.argv) {
    this.args = args;
  }

  async load(): Promise<Partial<ConfigOptions>> {
    const config: Partial<ConfigOptions> = {};

    for (let i = 0; i < this.args.length; i++) {
      const arg = this.args[i];

      switch (arg) {
        case '--port':
          if (i + 1 < this.args.length) {
            config.server = { ...config.server, port: parseInt(this.args[i + 1]) };
            i++;
          }
          break;

        case '--host':
          if (i + 1 < this.args.length) {
            config.server = { ...config.server, host: this.args[i + 1] };
            i++;
          }
          break;

        case '--db':
        case '--database':
          if (i + 1 < this.args.length) {
            config.database = { path: this.args[i + 1] };
            i++;
          }
          break;
      }
    }

    return config;
  }
}