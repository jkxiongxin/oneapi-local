import { OneAPIServer } from './server';
import { ConfigOptions } from './types';
import { DatabaseManager } from './database';

// 默认配置
const defaultConfig: ConfigOptions = {
  database: {
    path: './data/oneapi.db'
  },
  server: {
    port: parseInt(process.env.PORT || '3000'),
    host: process.env.HOST || '0.0.0.0'
  },
  cache: {
    cleanupInterval: 5 * 60 * 1000, // 5 minutes
    defaultTtl: 10 * 60 * 1000 // 10 minutes
  },
  rateLimiting: {
    syncInterval: 60 * 1000 // 1 minute
  }
};

async function main() {
  try {
    console.log('Starting OneAPI Server...');
    
    // 初始化数据库
    console.log('Initializing database...');
    const dbManager = new DatabaseManager();
    await dbManager.initialize(defaultConfig.database.path);
    
    // 创建并启动服务器
    const server = new OneAPIServer(defaultConfig);
    await server.start();
    
    console.log('OneAPI Server is running successfully!');
    
    // 优雅关闭处理
    process.on('SIGINT', async () => {
      console.log('Received SIGINT, shutting down gracefully...');
      await dbManager.close();
      process.exit(0);
    });
    
    process.on('SIGTERM', async () => {
      console.log('Received SIGTERM, shutting down gracefully...');
      await dbManager.close();
      process.exit(0);
    });
    
  } catch (error) {
    console.error('Failed to start OneAPI Server:', error);
    process.exit(1);
  }
}

// 启动应用
if (require.main === module) {
  main();
}

export { OneAPIServer, defaultConfig };