/**
 * OneAPI 示例索引
 * 包含所有使用示例的入口
 */

export * from './basic-usage';
export * from './multi-provider';
export * from './client-usage';

/**
 * 示例菜单
 */
export const examples = {
  'basic-usage': {
    name: '基本使用',
    description: '演示如何启动 OneAPI 服务器并配置基本的提供商',
    file: './basic-usage.ts'
  },
  'multi-provider': {
    name: '多提供商配置',
    description: '演示如何配置多个 LLM 提供商并实现负载均衡',
    file: './multi-provider.ts'
  },
  'client-usage': {
    name: '客户端使用',
    description: '演示如何使用各种客户端库与 OneAPI 交互',
    file: './client-usage.ts'
  }
};

/**
 * 运行特定示例
 */
export async function runExample(exampleName: keyof typeof examples) {
  console.log(`🎯 运行示例: ${examples[exampleName].name}`);
  console.log(`📝 描述: ${examples[exampleName].description}\n`);
  
  try {
    switch (exampleName) {
      case 'basic-usage':
        const { basicExample } = await import('./basic-usage');
        await basicExample();
        break;
        
      case 'multi-provider':
        const { multiProviderExample } = await import('./multi-provider');
        await multiProviderExample();
        break;
        
      case 'client-usage':
        const { runAllExamples } = await import('./client-usage');
        await runAllExamples();
        break;
        
      default:
        throw new Error(`未知示例: ${exampleName}`);
    }
    
    console.log(`✅ 示例 "${examples[exampleName].name}" 运行完成`);
    
  } catch (error) {
    console.error(`❌ 示例 "${examples[exampleName].name}" 运行失败:`, error);
    throw error;
  }
}

/**
 * 列出所有可用示例
 */
export function listExamples() {
  console.log('📚 可用示例:\n');
  
  Object.entries(examples).forEach(([key, example]) => {
    console.log(`🔹 ${key}`);
    console.log(`   名称: ${example.name}`);
    console.log(`   描述: ${example.description}`);
    console.log(`   文件: ${example.file}\n`);
  });
}

/**
 * 交互式示例选择器
 */
export async function interactiveExamples() {
  const readline = require('readline');
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  const askQuestion = (question: string): Promise<string> => {
    return new Promise((resolve) => {
      rl.question(question, (answer) => {
        resolve(answer.trim());
      });
    });
  };
  
  try {
    console.log('🎭 OneAPI 示例选择器\n');
    listExamples();
    
    const choice = await askQuestion('请选择要运行的示例 (输入示例名称或 "all" 运行所有示例): ');
    
    if (choice === 'all') {
      console.log('🚀 运行所有示例...\n');
      
      for (const exampleName of Object.keys(examples)) {
        await runExample(exampleName as keyof typeof examples);
        console.log('─'.repeat(50));
      }
      
      console.log('🎉 所有示例运行完成！');
      
    } else if (choice in examples) {
      await runExample(choice as keyof typeof examples);
      
    } else {
      console.log('❌ 无效的示例名称');
      console.log('可用选项:', Object.keys(examples).join(', '));
    }
    
  } catch (error) {
    console.error('❌ 交互式示例运行失败:', error);
  } finally {
    rl.close();
  }
}

// 如果直接运行此文件，启动交互式选择器
if (require.main === module) {
  const args = process.argv.slice(2);
  
  if (args.length === 0) {
    // 没有参数，启动交互式选择器
    interactiveExamples().catch(console.error);
  } else {
    const exampleName = args[0];
    
    if (exampleName === 'list') {
      // 列出所有示例
      listExamples();
    } else if (exampleName === 'all') {
      // 运行所有示例
      console.log('🚀 运行所有示例...\n');
      
      Object.keys(examples).forEach(async (name) => {
        try {
          await runExample(name as keyof typeof examples);
          console.log('─'.repeat(50));
        } catch (error) {
          console.error(`示例 ${name} 失败:`, error);
        }
      });
    } else if (exampleName in examples) {
      // 运行特定示例
      runExample(exampleName as keyof typeof examples).catch(console.error);
    } else {
      console.log('❌ 无效的示例名称');
      console.log('用法:');
      console.log('  node examples/index.js                  # 交互式选择器');
      console.log('  node examples/index.js list             # 列出所有示例');  
      console.log('  node examples/index.js all              # 运行所有示例');
      console.log('  node examples/index.js <example-name>   # 运行特定示例');
      console.log('\n可用示例:', Object.keys(examples).join(', '));
    }
  }
}