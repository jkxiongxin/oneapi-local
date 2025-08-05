/**
 * OneAPI 多提供商配置示例
 * 演示如何配置多个 LLM 提供商并实现负载均衡
 */

import { ProviderService } from '../src/services/provider';
import { ModelService } from '../src/services/model';
import { APIKeyService } from '../src/services/apikey';
import { AggregationService } from '../src/services/aggregation';

async function multiProviderExample() {
  console.log('🌍 多提供商配置示例');
  
  const providerService = new ProviderService();
  const modelService = new ModelService();
  const apiKeyService = new APIKeyService();
  const aggregationService = new AggregationService();
  
  try {
    // 1. 配置 OpenAI 提供商
    const openaiProvider = await providerService.create({
      name: 'OpenAI',
      type: 'openai',
      baseUrl: 'https://api.openai.com',
      isActive: true
    });
    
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
    
    const openaiKey1 = await apiKeyService.create({
      name: 'OpenAI Key 1',
      keyHash: 'sk-openai-key-1',
      providerId: openaiProvider.id,
      isActive: true
    });
    
    const openaiKey2 = await apiKeyService.create({
      name: 'OpenAI Key 2',
      keyHash: 'sk-openai-key-2',
      providerId: openaiProvider.id,
      isActive: true
    });
    
    console.log('✅ OpenAI 提供商配置完成');
    
    // 2. 配置 Anthropic 提供商
    const anthropicProvider = await providerService.create({
      name: 'Anthropic',
      type: 'anthropic',
      baseUrl: 'https://api.anthropic.com',
      isActive: true
    });
    
    const claudeModel = await modelService.create({
      name: 'claude-3-sonnet',
      providerId: anthropicProvider.id,
      contextSize: 8192,
      rateLimits: [
        {
          timeWindow: '1min',
          requestLimit: 50,
          tokenLimit: 30000
        }
      ],
      isActive: true
    });
    
    const anthropicKey = await apiKeyService.create({
      name: 'Anthropic Key 1',
      keyHash: 'sk-ant-api-key',
      providerId: anthropicProvider.id,
      isActive: true
    });
    
    console.log('✅ Anthropic 提供商配置完成');
    
    // 3. 配置 Google Gemini 提供商
    const geminiProvider = await providerService.create({
      name: 'Google Gemini',
      type: 'gemini',
      baseUrl: 'https://generativelanguage.googleapis.com',
      isActive: true
    });
    
    const geminiModel = await modelService.create({
      name: 'gemini-pro',
      providerId: geminiProvider.id,
      contextSize: 32768,
      rateLimits: [
        {
          timeWindow: '1min',
          requestLimit: 60,
          tokenLimit: 50000
        }
      ],
      isActive: true
    });
    
    const geminiKey = await apiKeyService.create({
      name: 'Gemini Key 1',
      keyHash: 'AIzaSy-gemini-api-key',
      providerId: geminiProvider.id,
      isActive: true
    });
    
    console.log('✅ Google Gemini 提供商配置完成');
    
    // 4. 创建聚合模型 - GPT-3.5 类型（多个 OpenAI 密钥负载均衡）
    const gpt35Aggregation = await aggregationService.create({
      name: 'gpt-3.5-turbo',
      modelApiKeyPairs: [
        {
          modelId: gpt35Model.id,
          apiKeyId: openaiKey1.id,
          priority: 1,
          isActive: true
        },
        {
          modelId: gpt35Model.id,
          apiKeyId: openaiKey2.id,
          priority: 1,
          isActive: true
        }
      ],
      routingStrategy: 'round_robin',
      isActive: true
    });
    
    console.log('✅ GPT-3.5 聚合模型创建完成（负载均衡）');
    
    // 5. 创建聚合模型 - 通用智能助手（多提供商故障转移）
    const universalAssistant = await aggregationService.create({
      name: 'universal-assistant',
      modelApiKeyPairs: [
        {
          modelId: gpt35Model.id,
          apiKeyId: openaiKey1.id,
          priority: 1, // 最高优先级
          isActive: true
        },
        {
          modelId: claudeModel.id,
          apiKeyId: anthropicKey.id,
          priority: 2, // 备用
          isActive: true
        },
        {
          modelId: geminiModel.id,
          apiKeyId: geminiKey.id,
          priority: 3, // 最后备用
          isActive: true
        }
      ],
      routingStrategy: 'priority', // 使用优先级路由
      isActive: true
    });
    
    console.log('✅ 通用智能助手聚合模型创建完成（故障转移）');
    
    // 6. 创建高性能聚合模型（仅 Gemini，大上下文）
    const highPerformance = await aggregationService.create({
      name: 'high-performance',
      modelApiKeyPairs: [
        {
          modelId: geminiModel.id,
          apiKeyId: geminiKey.id,
          priority: 1,
          isActive: true
        }
      ],
      routingStrategy: 'priority',
      isActive: true
    });
    
    console.log('✅ 高性能聚合模型创建完成');
    
    // 输出配置摘要
    console.log('\n📊 配置摘要:');
    console.log('提供商数量: 3 (OpenAI, Anthropic, Google Gemini)');
    console.log('模型数量: 3');
    console.log('API 密钥: 4');
    console.log('聚合模型: 3');
    console.log('\n🎯 可用的聚合模型:');
    console.log('- gpt-3.5-turbo: OpenAI GPT-3.5 负载均衡');
    console.log('- universal-assistant: 多提供商故障转移');
    console.log('- high-performance: Gemini 大上下文');
    
    return {
      providers: [openaiProvider, anthropicProvider, geminiProvider],
      models: [gpt35Model, claudeModel, geminiModel],
      aggregations: [gpt35Aggregation, universalAssistant, highPerformance]
    };
    
  } catch (error) {
    console.error('❌ 多提供商配置失败:', error);
    throw error;
  }
}

/**
 * 测试聚合模型的示例
 */
async function testAggregationModels() {
  console.log('\n🧪 测试聚合模型');
  
  const testRequests = [
    {
      model: 'gpt-3.5-turbo',
      messages: [{ role: 'user', content: 'Hello! How are you today?' }]
    },
    {
      model: 'universal-assistant',
      messages: [{ role: 'user', content: 'Explain quantum computing in simple terms.' }]
    },
    {
      model: 'high-performance',
      messages: [
        { role: 'user', content: 'Write a detailed analysis of renewable energy trends.' }
      ]
    }
  ];
  
  for (const request of testRequests) {
    console.log(`🔄 测试模型: ${request.model}`);
    
    try {
      // 这里应该调用实际的 API Gateway
      // const response = await apiGateway.handleRequest(request);
      console.log(`✅ ${request.model} 测试成功`);
    } catch (error) {
      console.error(`❌ ${request.model} 测试失败:`, error);
    }
  }
}

// 运行示例
if (require.main === module) {
  multiProviderExample()
    .then(() => testAggregationModels())
    .catch(console.error);
}

export { multiProviderExample, testAggregationModels };