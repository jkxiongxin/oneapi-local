/**
 * OneAPI 基本使用示例
 * 演示如何启动服务器并配置基本的提供商
 */

import { OneAPIServer } from '../src/server';
import { ProviderService } from '../src/services/provider';
import { ModelService } from '../src/services/model';
import { APIKeyService } from '../src/services/apikey';
import { AggregationService } from '../src/services/aggregation';
import { ConfigManager, FileConfigSource, EnvironmentConfigSource } from '../src/config';

async function basicExample() {
  console.log('🚀 OneAPI 基本使用示例');
  
  // 1. 创建配置管理器
  const configManager = new ConfigManager({
    database: { path: './data/example.db' },
    server: { port: 3001, host: 'localhost' },
    cache: { cleanupInterval: 300000, defaultTtl: 600000 },
    rateLimiting: { syncInterval: 60000 }
  });

  // 添加配置源
  configManager.addSource(new EnvironmentConfigSource());
  configManager.addSource(new FileConfigSource('./config/example.json'));
  
  // 加载配置
  const config = await configManager.load();
  
  // 2. 创建并启动服务器
  const server = new OneAPIServer(config);
  
  try {
    await server.start();
    console.log('✅ 服务器启动成功');
    
    // 3. 配置服务
    await setupProviders();
    
    console.log('✅ 基本配置完成，服务器运行在 http://localhost:3001');
    console.log('📖 API 文档: http://localhost:3001/health');
    
  } catch (error) {
    console.error('❌ 启动失败:', error);
    process.exit(1);
  }
}

async function setupProviders() {
  const providerService = new ProviderService();
  const modelService = new ModelService();
  const apiKeyService = new APIKeyService();
  const aggregationService = new AggregationService();
  
  try {
    // 创建 OpenAI 提供商
    const openaiProvider = await providerService.create({
      name: 'OpenAI',
      type: 'openai',
      baseUrl: 'https://api.openai.com',
      isActive: true
    });
    
    console.log('✅ 创建 OpenAI 提供商成功');
    
    // 创建模型
    const gpt35Model = await modelService.create({
      name: 'gpt-3.5-turbo',
      providerId: openaiProvider.id,
      contextSize: 4096,
      rateLimits: [
        {
          timeWindow: '1min',
          requestLimit: 60,
          tokenLimit: 40000
        }
      ],
      isActive: true
    });
    
    console.log('✅ 创建 GPT-3.5 模型成功');
    
    // 创建 API 密钥（注意：这里使用示例密钥，实际使用时请替换为真实密钥）
    const apiKey = await apiKeyService.create({
      name: 'OpenAI Key 1',
      keyHash: 'sk-example-key-replace-with-real-key',
      providerId: openaiProvider.id,
      isActive: true
    });
    
    console.log('✅ 创建 API 密钥成功');
    
    // 创建聚合模型
    const aggregation = await aggregationService.create({
      name: 'gpt-3.5-turbo',
      modelApiKeyPairs: [
        {
          modelId: gpt35Model.id,
          apiKeyId: apiKey.id,
          priority: 1,
          isActive: true
        }
      ],
      routingStrategy: 'round_robin',
      isActive: true
    });
    
    console.log('✅ 创建聚合模型成功');
    
    return {
      provider: openaiProvider,
      model: gpt35Model,
      apiKey,
      aggregation
    };
    
  } catch (error) {
    console.error('❌ 配置提供商失败:', error);
    throw error;
  }
}

// 运行示例
if (require.main === module) {
  basicExample().catch(console.error);
}

export { basicExample, setupProviders };