/**
 * OneAPI 客户端使用示例
 * 演示如何使用各种客户端库与 OneAPI 交互
 */

import OpenAI from 'openai';
import axios from 'axios';

// OneAPI 服务器配置
const ONEAPI_BASE_URL = 'http://localhost:3000/v1';
const API_KEY = 'sk-your-api-key-here';

/**
 * 使用 OpenAI 官方客户端库
 */
async function useOpenAIClient() {
  console.log('🤖 使用 OpenAI 客户端库');
  
  const client = new OpenAI({
    baseURL: ONEAPI_BASE_URL,
    apiKey: API_KEY
  });
  
  try {
    // 1. 基本聊天完成
    console.log('💬 基本聊天完成...');
    const response = await client.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        { role: 'user', content: 'Hello! Please introduce yourself.' }
      ],
      max_tokens: 150
    });
    
    console.log('助手回复:', response.choices[0].message.content);
    console.log('Token 使用:', response.usage);
    
    // 2. 流式响应
    console.log('\\n🌊 流式响应...');
    const stream = await client.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [
        { role: 'user', content: 'Count from 1 to 10 slowly.' }
      ],
      stream: true,
      max_tokens: 100
    });
    
    console.log('流式输出:');
    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content || '';
      if (content) {
        process.stdout.write(content);
      }
    }
    console.log('\\n✅ 流式响应完成');
    
    // 3. 多轮对话
    console.log('\\n💭 多轮对话...');
    const conversation = await client.chat.completions.create({
      model: 'universal-assistant',
      messages: [
        { role: 'system', content: 'You are a helpful assistant that loves to tell jokes.' },
        { role: 'user', content: 'Tell me a programming joke.' },
        { role: 'assistant', content: 'Why do programmers prefer dark mode? Because light attracts bugs!' },
        { role: 'user', content: 'Tell me another one!' }
      ],
      max_tokens: 100
    });
    
    console.log('笑话:', conversation.choices[0].message.content);
    
  } catch (error) {
    console.error('❌ OpenAI 客户端错误:', error);
  }
}

/**
 * 使用 Axios HTTP 客户端
 */
async function useAxiosClient() {
  console.log('\\n🌐 使用 Axios HTTP 客户端');
  
  const client = axios.create({
    baseURL: ONEAPI_BASE_URL,
    headers: {
      'Authorization': `Bearer ${API_KEY}`,
      'Content-Type': 'application/json'
    }
  });
  
  try {
    // 1. 获取可用模型
    console.log('📋 获取模型列表...');
    const modelsResponse = await client.get('/models');
    console.log('可用模型:', modelsResponse.data.data.map((m: any) => m.id));
    
    // 2. 发送聊天请求
    console.log('\\n💬 发送聊天请求...');
    const chatResponse = await client.post('/chat/completions', {
      model: 'gpt-3.5-turbo',
      messages: [
        { role: 'user', content: 'What is the capital of France?' }
      ],
      temperature: 0.7,
      max_tokens: 50
    });
    
    console.log('回复:', chatResponse.data.choices[0].message.content);
    console.log('模型:', chatResponse.data.model);
    console.log('Token 使用:', chatResponse.data.usage);
    
    // 3. 错误处理示例
    console.log('\\n⚠️ 错误处理示例...');
    try {
      await client.post('/chat/completions', {
        model: 'non-existent-model',
        messages: [{ role: 'user', content: 'Test' }]
      });
    } catch (errorResponse) {
      if (axios.isAxiosError(errorResponse)) {
        console.log('捕获到预期错误:', errorResponse.response?.data.error.message);
      }
    }
    
  } catch (error) {
    console.error('❌ Axios 客户端错误:', error);
  }
}

/**
 * 使用原生 fetch API
 */
async function useFetchAPI() {
  console.log('\\n🚀 使用原生 Fetch API');
  
  try {
    // 发送请求
    const response = await fetch(`${ONEAPI_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'high-performance',
        messages: [
          { role: 'user', content: 'Explain the concept of machine learning in one paragraph.' }
        ],
        max_tokens: 200
      })
    });
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(`API Error: ${error.error.message}`);
    }
    
    const data = await response.json();
    console.log('ML 解释:', data.choices[0].message.content);
    console.log('响应时间:', data.created);
    
  } catch (error) {
    console.error('❌ Fetch API 错误:', error);
  }
}

/**
 * 高级用法示例
 */
async function advancedUsage() {
  console.log('\\n🎯 高级用法示例');
  
  const client = new OpenAI({
    baseURL: ONEAPI_BASE_URL,
    apiKey: API_KEY
  });
  
  try {
    // 1. 并发请求
    console.log('⚡ 并发请求测试...');
    const promises = [
      client.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: 'What is 2+2?' }]
      }),
      client.chat.completions.create({
        model: 'universal-assistant',
        messages: [{ role: 'user', content: 'What is the weather like?' }]
      }),
      client.chat.completions.create({
        model: 'high-performance',
        messages: [{ role: 'user', content: 'Summarize quantum physics.' }]
      })
    ];
    
    const results = await Promise.all(promises);
    results.forEach((result, index) => {
      console.log(`请求 ${index + 1} 结果:`, result.choices[0].message.content?.substring(0, 50) + '...');
    });
    
    // 2. 重试机制示例
    console.log('\\n🔄 重试机制示例...');
    let retries = 3;
    let success = false;
    
    while (retries > 0 && !success) {
      try {
        const response = await client.chat.completions.create({
          model: 'gpt-3.5-turbo',
          messages: [{ role: 'user', content: 'Test message' }],
          max_tokens: 10
        });
        
        console.log('✅ 请求成功:', response.choices[0].message.content);
        success = true;
      } catch (error) {
        retries--;
        console.log(`⚠️ 请求失败，剩余重试次数: ${retries}`);
        
        if (retries > 0) {
          // 指数退避
          await new Promise(resolve => setTimeout(resolve, (3 - retries) * 1000));
        }
      }
    }
    
    if (!success) {
      console.log('❌ 所有重试都失败了');
    }
    
    // 3. 多模态内容示例（如果支持）
    console.log('\\n🖼️ 多模态内容示例...');
    const multimodalResponse = await client.chat.completions.create({
      model: 'universal-assistant',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Describe this image:' },
            {
              type: 'image',
              image: {
                url: 'https://example.com/image.jpg'
              }
            }
          ]
        }
      ]
    });
    
    console.log('图像描述:', multimodalResponse.choices[0].message.content);
    
  } catch (error) {
    console.error('❌ 高级用法错误:', error);
  }
}

/**
 * 性能测试
 */
async function performanceTest() {
  console.log('\\n📊 性能测试');
  
  const client = new OpenAI({
    baseURL: ONEAPI_BASE_URL,
    apiKey: API_KEY
  });
  
  try {
    const testCount = 10;
    const startTime = Date.now();
    
    console.log(`🏃‍♂️ 发送 ${testCount} 个并发请求...`);
    
    const promises = Array.from({ length: testCount }, (_, i) =>
      client.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: `Test message ${i + 1}` }],
        max_tokens: 10
      })
    );
    
    const results = await Promise.all(promises);
    const endTime = Date.now();
    
    const totalTime = endTime - startTime;
    const avgTime = totalTime / testCount;
    const totalTokens = results.reduce((sum, result) => sum + (result.usage?.total_tokens || 0), 0);
    
    console.log('📈 性能统计:');
    console.log(`总时间: ${totalTime}ms`);
    console.log(`平均响应时间: ${avgTime.toFixed(2)}ms`);
    console.log(`总 Token 数: ${totalTokens}`);
    console.log(`吞吐量: ${(testCount / (totalTime / 1000)).toFixed(2)} 请求/秒`);
    
  } catch (error) {
    console.error('❌ 性能测试错误:', error);
  }
}

// 运行所有示例
async function runAllExamples() {
  console.log('🎭 OneAPI 客户端使用示例\\n');
  
  await useOpenAIClient();
  await useAxiosClient();
  await useFetchAPI();
  await advancedUsage();
  await performanceTest();
  
  console.log('\\n🎉 所有示例运行完成！');
}

// 如果直接运行此文件
if (require.main === module) {
  runAllExamples().catch(console.error);
}

export {
  useOpenAIClient,
  useAxiosClient,
  useFetchAPI,
  advancedUsage,
  performanceTest,
  runAllExamples
};