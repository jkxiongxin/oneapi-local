# OneAPI - LLM 聚合转发工具

OneAPI 是一个强大的 LLM（大语言模型）服务聚合转发工具，提供统一的 API 入口来访问多个 LLM 提供商（OpenAI、Anthropic、Google Gemini 等）。它具有智能路由、负载均衡、速率限制、错误恢复等企业级功能。

## 🚀 特性

- **多提供商支持**：集成多个 LLM 提供商（OpenAI、Anthropic Claude、Google Gemini）
- **统一 API 接口**：提供兼容 OpenAI 的标准化 API 接口
- **智能路由**：支持轮询和优先级路由策略
- **负载均衡**：自动在多个提供商之间分配请求
- **速率限制**：精确的请求和 token 级别的速率控制
- **错误恢复**：自动故障转移到备用提供商
- **实时监控**：完整的健康检查和性能监控
- **缓存系统**：内存缓存提升响应速度
- **配置管理**：灵活的配置系统支持多种配置源

## 📦 安装

### 前提条件

- Node.js >= 18.0.0
- SQLite3

### 使用 npm 安装

```bash
npm install oneapi
```

### 使用 pnpm 安装

```bash
pnpm install oneapi
```

### 从源码构建

```bash
git clone https://github.com/oneapi/oneapi.git
cd oneapi
pnpm install
pnpm build
```

## 🏃‍♂️ 快速开始

### 1. 基本使用

```typescript
import { OneAPIServer } from 'oneapi';

const server = new OneAPIServer({
  database: {
    path: './data/oneapi.db'
  },
  server: {
    port: 3000,
    host: '0.0.0.0'
  }
});

await server.start();
console.log('OneAPI Server is running on port 3000');
```

### 2. 配置提供商

```typescript
import { ProviderService, ModelService, APIKeyService } from 'oneapi';

const providerService = new ProviderService();
const modelService = new ModelService();
const apiKeyService = new APIKeyService();

// 添加 OpenAI 提供商
const openaiProvider = await providerService.create({
  name: 'OpenAI',
  type: 'openai',
  baseUrl: 'https://api.openai.com',
  isActive: true
});

// 添加模型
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

// 添加 API 密钥
await apiKeyService.create({
  name: 'OpenAI Key 1',
  keyHash: 'sk-your-openai-api-key',
  providerId: openaiProvider.id,
  isActive: true
});
```

### 3. 创建聚合模型

```typescript
import { AggregationService } from 'oneapi';

const aggregationService = new AggregationService();

// 创建聚合模型
const aggregation = await aggregationService.create({
  name: 'gpt-3.5-turbo',
  modelApiKeyPairs: [
    {
      modelId: gpt35Model.id,
      apiKeyId: 'your-api-key-id',
      priority: 1,
      isActive: true
    }
  ],
  routingStrategy: 'round_robin',
  isActive: true
});
```

### 4. 发送请求

使用标准的 OpenAI 客户端库：

```typescript
import OpenAI from 'openai';

const client = new OpenAI({
  baseURL: 'http://localhost:3000/v1',
  apiKey: 'your-api-key'
});

const response = await client.chat.completions.create({
  model: 'gpt-3.5-turbo',
  messages: [
    { role: 'user', content: 'Hello, world!' }
  ]
});

console.log(response.choices[0].message.content);
```

或使用 curl：

```bash
curl -X POST http://localhost:3000/v1/chat/completions \\
  -H \"Content-Type: application/json\" \\
  -H \"Authorization: Bearer your-api-key\" \\
  -d '{
    \"model\": \"gpt-3.5-turbo\",
    \"messages\": [
      {\"role\": \"user\", \"content\": \"Hello, world!\"}
    ]
  }'
```

## ⚙️ 配置

OneAPI 支持多种配置方式：

### 环境变量

```bash
PORT=3000
HOST=0.0.0.0
DB_PATH=./data/oneapi.db
CACHE_DEFAULT_TTL=600000
RATE_LIMIT_SYNC_INTERVAL=60000
```

### 配置文件

创建 `config/default.json`：

```json
{
  \"database\": {
    \"path\": \"./data/oneapi.db\"
  },
  \"server\": {
    \"port\": 3000,
    \"host\": \"0.0.0.0\"
  },
  \"cache\": {
    \"cleanupInterval\": 300000,
    \"defaultTtl\": 600000
  },
  \"rateLimiting\": {
    \"syncInterval\": 60000
  }
}
```

### 命令行参数

```bash
oneapi --port 3000 --host 0.0.0.0 --database ./data/oneapi.db
```

## 🔧 API 接口

### 聊天完成

```
POST /v1/chat/completions
```

兼容 OpenAI Chat Completions API：

```json
{
  \"model\": \"gpt-3.5-turbo\",
  \"messages\": [
    {\"role\": \"user\", \"content\": \"Hello!\"}
  ],
  \"max_tokens\": 1000,
  \"temperature\": 0.7
}
```

### 模型列表

```
GET /v1/models
```

返回可用的聚合模型列表。

### 健康检查

```
GET /health
```

返回服务健康状态。

### 管理接口

- `GET /admin/providers` - 获取提供商列表
- `POST /admin/providers` - 创建提供商
- `GET /admin/models` - 获取模型列表
- `POST /admin/models` - 创建模型
- `GET /admin/apikeys` - 获取 API 密钥列表
- `POST /admin/apikeys` - 创建 API 密钥
- `GET /admin/aggregations` - 获取聚合模型列表
- `POST /admin/aggregations` - 创建聚合模型
- `GET /admin/usage` - 获取使用统计
- `GET /admin/logs` - 获取请求日志

## 📊 监控

OneAPI 提供完整的监控功能：

### 健康检查

```bash
curl http://localhost:3000/health
```

返回：

```json
{
  \"status\": \"healthy\",
  \"services\": {
    \"database\": true,
    \"memory\": true,
    \"disk_space\": true
  },
  \"timestamp\": \"2024-01-01T00:00:00.000Z\"
}
```

### 性能指标

健康监控器会跟踪以下指标：

- 系统运行时间
- 内存使用情况
- CPU 使用率
- 请求计数和错误率
- 活跃连接数
- 响应时间统计（平均值、P95、P99）
- 提供商健康状态
- 数据库和缓存状态

## 🛠️ 开发

### 设置开发环境

```bash
git clone https://github.com/oneapi/oneapi.git
cd oneapi
pnpm install
```

### 运行开发服务器

```bash
pnpm dev
```

### 运行测试

```bash
# 运行所有测试
pnpm test

# 运行测试并生成覆盖率报告
pnpm test:coverage

# 运行 linting
pnpm lint

# 格式化代码
pnpm format
```

### 构建

```bash
pnpm build
```

## 🔐 安全性

OneAPI 实现了多层安全机制：

1. **API 密钥认证**：支持 Bearer token 和 x-api-key 头认证
2. **速率限制**：防止 API 滥用
3. **输入验证**：严格的请求验证
4. **错误处理**：安全的错误响应，不泄露敏感信息
5. **日志清理**：自动清理日志中的敏感信息

## 📈 性能优化

- **内存缓存**：缓存频繁访问的数据
- **连接池**：数据库连接复用
- **请求去重**：避免重复请求
- **压缩**：响应数据压缩
- **并发处理**：异步处理提升并发能力

## 🤝 贡献

我们欢迎社区贡献！请查看 [CONTRIBUTING.md](CONTRIBUTING.md) 了解详细信息。

### 开发流程

1. Fork 项目
2. 创建功能分支：`git checkout -b feature/amazing-feature`
3. 提交更改：`git commit -m 'Add amazing feature'`
4. 推送到分支：`git push origin feature/amazing-feature`
5. 创建 Pull Request

## 📄 许可证

本项目使用 MIT 许可证。详见 [LICENSE](LICENSE) 文件。

## 🆘 支持

如果您遇到问题或有疑问：

1. 查看 [FAQ](docs/FAQ.md)
2. 搜索现有的 [Issues](https://github.com/oneapi/oneapi/issues)
3. 创建新的 Issue
4. 加入我们的 [Discord 社区](https://discord.gg/oneapi)

## 🗺️ 路线图

- [ ] 支持更多 LLM 提供商
- [ ] Web 管理界面
- [ ] 插件系统
- [ ] 多租户支持
- [ ] 分布式部署
- [ ] 实时流式处理优化
- [ ] GraphQL API 支持

## 🙏 致谢

感谢所有为 OneAPI 做出贡献的开发者和社区成员！

---

如果觉得 OneAPI 对您有帮助，请给我们一个 ⭐ Star！