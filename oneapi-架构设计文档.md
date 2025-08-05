# OneAPI 聚合模型转发工具 - 架构设计文档

## 1. 系统整体架构

### 1.1 架构概览
OneAPI 采用分层架构设计，包含应用层、服务层、数据层和外部集成层。系统基于现有 LLMs 项目构建，通过模块化设计实现高可扩展性和高可维护性。

```
┌─────────────────────────────────────────────────────────┐
│                    应用层 (Application Layer)             │
├─────────────────────────────────────────────────────────┤
│  API Gateway  │  Request Handler  │  Response Handler   │
├─────────────────────────────────────────────────────────┤
│                    服务层 (Service Layer)                │
├─────────────────────────────────────────────────────────┤
│ Provider │ Model │ APIKey │ Aggregation │ Routing │Rate │
│ Service  │Service│Service │   Service   │ Service │Limit│
├─────────────────────────────────────────────────────────┤
│ Transform Service (基于 LLMs 项目)                        │
├─────────────────────────────────────────────────────────┤
│                    数据层 (Data Layer)                   │
├─────────────────────────────────────────────────────────┤
│    Database    │      Cache       │   Configuration     │
├─────────────────────────────────────────────────────────┤
│                  外部集成层 (External Layer)              │
├─────────────────────────────────────────────────────────┤
│  OpenAI API  │ Anthropic API │ Gemini API │ Other APIs  │
└─────────────────────────────────────────────────────────┘
```

### 1.2 核心数据流

```
用户请求 → API Gateway → 请求类型识别 → 转换为统一格式 
    ↓
智能路由选择 → 频率限制检查 → 选择模型-APIKey → 转换目标格式
    ↓
外部API调用 → 响应接收 → 转换回原格式 → 返回用户
```

## 2. 技术选型

### 2.1 核心技术栈
- **运行时**：Node.js 18+
- **开发语言**：TypeScript
- **HTTP 框架**：Express.js / Fastify
- **通信协议**：HTTP (非 HTTPS)
- **依赖管理**：pnpm
- **构建工具**：esbuild (继承 LLMs 项目)
- **代码规范**：ESLint + Prettier

### 2.2 数据存储
- **关系数据库**：SQLite (主要配置数据，轻量级部署)
- **缓存层**：Node.js Memory (频率限制统计、热点数据、轻量级缓存)

### 2.3 外部依赖
- **LLMs 项目**：核心转换器系统
- **各厂商 API**：OpenAI、Anthropic、Gemini 等

## 3. 模块设计

### 3.1 应用层 (Application Layer)

#### 3.1.1 API Gateway
**职责**：请求接入、路由分发、中间件管理
```typescript
class APIGateway {
  // 请求类型识别
  identifyRequestType(path: string): RequestType
  
  // 路由到对应处理器
  routeToHandler(request: Request): Handler
  
  // 中间件管道
  applyMiddleware(request: Request): Promise<Request>
}
```

**支持的端点**：
- `/v1/chat/completions` (OpenAI 格式)
- `/v1/messages` (Anthropic 格式)
- `/v1beta/models/:modelName:generateContent` (Gemini 格式)
- `/v1beta/models/:modelName:streamGenerateContent?alt=sse` (Gemini 流式格式)
- 扩展接口：`/v1/oneapi/*`

#### 3.1.2 Request Handler
**职责**：处理特定类型请求、调用服务层
```typescript
interface RequestHandler {
  handle(request: UnifiedRequest): Promise<UnifiedResponse>
}

class OpenAIRequestHandler implements RequestHandler {
  handle(request: UnifiedRequest): Promise<UnifiedResponse>
}

class AnthropicRequestHandler implements RequestHandler {
  handle(request: UnifiedRequest): Promise<UnifiedResponse>
}
```

#### 3.1.3 Response Handler
**职责**：响应格式转换、错误处理
```typescript
class ResponseHandler {
  transformToOriginalFormat(
    response: UnifiedResponse,
    originalType: RequestType
  ): FormattedResponse
  
  handleError(error: Error, requestType: RequestType): ErrorResponse
  
  handleStreamResponse(stream: Stream, requestType: RequestType): Stream
}
```

### 3.2 服务层 (Service Layer)

#### 3.2.1 Provider Service
**职责**：提供商配置管理
```typescript
interface Provider {
  id: string
  name: string
  type: 'openai' | 'anthropic' | 'gemini'
  baseUrl?: string
  isActive: boolean
}

class ProviderService {
  async createProvider(provider: Provider): Promise<Provider>
  async getProvider(id: string): Promise<Provider>
  async updateProvider(id: string, updates: Partial<Provider>): Promise<Provider>
  async deleteProvider(id: string): Promise<void>
  async listProviders(): Promise<Provider[]>
}
```

#### 3.2.2 Model Service
**职责**：模型配置管理
```typescript
interface Model {
  id: string
  name: string
  providerId: string
  contextSize: number
  rateLimits: RateLimit[]
  isActive: boolean
}

interface RateLimit {
  timeWindow: '1min' | '1hour' | '1day' | '1month'
  requestLimit?: number
  tokenLimit?: number
}

class ModelService {
  async createModel(model: Model): Promise<Model>
  async getModel(id: string): Promise<Model>
  async updateModel(id: string, updates: Partial<Model>): Promise<Model>
  async deleteModel(id: string): Promise<void>
  async getModelsByProvider(providerId: string): Promise<Model[]>
}
```

#### 3.2.3 APIKey Service
**职责**：API Key 管理
```typescript
interface APIKey {
  id: string
  name: string
  key: string // 加密存储
  providerId: string
  isActive: boolean
  lastUsed?: Date
}

class APIKeyService {
  async createAPIKey(apiKey: APIKey): Promise<APIKey>
  async getAPIKey(id: string): Promise<APIKey>
  async updateAPIKey(id: string, updates: Partial<APIKey>): Promise<APIKey>
  async deleteAPIKey(id: string): Promise<void>
  async getAPIKeysByProvider(providerId: string): Promise<APIKey[]>
  async validateAPIKey(key: string): Promise<boolean>
}
```

#### 3.2.4 Aggregation Service
**职责**：聚合模型配置管理
```typescript
interface AggregationModel {
  id: string
  name: string
  modelApiKeyPairs: ModelApiKeyPair[]
  routingStrategy: 'round_robin' | 'priority'
  isActive: boolean
}

interface ModelApiKeyPair {
  modelId: string
  apiKeyId: string
  priority?: number // 用于优先级路由
}

class AggregationService {
  async createAggregation(aggregation: AggregationModel): Promise<AggregationModel>
  async getAggregation(name: string): Promise<AggregationModel>
  async updateAggregation(name: string, updates: Partial<AggregationModel>): Promise<AggregationModel>
  async deleteAggregation(name: string): Promise<void>
}
```

#### 3.2.5 Routing Service
**职责**：智能路由选择
```typescript
class RoutingService {
  async selectModelApiKeyPair(
    aggregationName: string,
    request: UnifiedRequest
  ): Promise<ModelApiKeyPair>
  
  private async checkRateLimit(
    modelId: string,
    apiKeyId: string
  ): Promise<boolean>
  
  private async applyRoundRobinStrategy(
    pairs: ModelApiKeyPair[]
  ): Promise<ModelApiKeyPair>
  
  private async applyPriorityStrategy(
    pairs: ModelApiKeyPair[]
  ): Promise<ModelApiKeyPair>
}
```

#### 3.2.6 Rate Limiting Service
**职责**：频率限制管理
```typescript
interface UsageRecord {
  modelId: string
  apiKeyId: string
  requestCount: number
  tokenCount: number
  windowStart: Date
  windowDuration: string
}

class RateLimitingService {
  constructor(private memoryCache: MemoryCache) {}
  
  async checkRateLimit(
    modelId: string,
    apiKeyId: string,
    tokenCount: number
  ): Promise<boolean>
  
  async recordUsage(
    modelId: string,
    apiKeyId: string,
    tokenCount: number
  ): Promise<void>
  
  async syncToDatabase(): Promise<void> // 定时同步缓存数据到 SQLite
  
  private getCacheKey(modelId: string, apiKeyId: string, window: string): string
}
```

#### 3.2.7 Transform Service
**职责**：基于 LLMs 项目的格式转换
```typescript
class TransformService {
  constructor(private llmsTransformers: LLMSTransformers) {}
  
  async transformRequestIn(
    request: any,
    sourceType: RequestType
  ): Promise<UnifiedRequest>
  
  async transformRequestOut(
    request: UnifiedRequest,
    targetType: ProviderType
  ): Promise<any>
  
  async transformResponseIn(
    response: any,
    sourceType: ProviderType
  ): Promise<UnifiedResponse>
  
  async transformResponseOut(
    response: UnifiedResponse,
    targetType: RequestType
  ): Promise<any>
}
```

### 3.3 数据层 (Data Layer)

#### 3.3.1 数据库设计 (SQLite)
```sql
-- 提供商表
CREATE TABLE providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  base_url TEXT,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 模型表
CREATE TABLE models (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  context_size INTEGER DEFAULT 4096,
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (provider_id) REFERENCES providers(id)
);

-- 频率限制表
CREATE TABLE rate_limits (
  id TEXT PRIMARY KEY,
  model_id TEXT NOT NULL,
  time_window TEXT NOT NULL,
  request_limit INTEGER,
  token_limit INTEGER,
  FOREIGN KEY (model_id) REFERENCES models(id)
);

-- API Key 表
CREATE TABLE api_keys (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  key_hash TEXT NOT NULL, -- 加密存储
  provider_id TEXT NOT NULL,
  is_active INTEGER DEFAULT 1,
  last_used DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (provider_id) REFERENCES providers(id)
);

-- 聚合模型表
CREATE TABLE aggregation_models (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  routing_strategy TEXT DEFAULT 'round_robin',
  is_active INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 模型-APIKey 关联表
CREATE TABLE model_apikey_pairs (
  id TEXT PRIMARY KEY,
  aggregation_id TEXT NOT NULL,
  model_id TEXT NOT NULL,
  api_key_id TEXT NOT NULL,
  priority INTEGER DEFAULT 0,
  FOREIGN KEY (aggregation_id) REFERENCES aggregation_models(id),
  FOREIGN KEY (model_id) REFERENCES models(id),
  FOREIGN KEY (api_key_id) REFERENCES api_keys(id)
);

-- 使用统计表
CREATE TABLE usage_records (
  id TEXT PRIMARY KEY,
  model_id TEXT NOT NULL,
  api_key_id TEXT NOT NULL,
  request_count INTEGER DEFAULT 0,
  token_count INTEGER DEFAULT 0,
  window_start DATETIME NOT NULL,
  window_duration TEXT NOT NULL,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (model_id) REFERENCES models(id),
  FOREIGN KEY (api_key_id) REFERENCES api_keys(id)
);

-- 创建索引以提高查询性能
CREATE INDEX idx_providers_type ON providers(type);
CREATE INDEX idx_models_provider_id ON models(provider_id);
CREATE INDEX idx_api_keys_provider_id ON api_keys(provider_id);
CREATE INDEX idx_model_apikey_pairs_aggregation_id ON model_apikey_pairs(aggregation_id);
CREATE INDEX idx_usage_records_model_api_key ON usage_records(model_id, api_key_id);
CREATE INDEX idx_usage_records_window ON usage_records(window_start, window_duration);
```

#### 3.3.2 缓存策略
```typescript
interface CacheStrategy {
  // 频率限制缓存 (Memory)
  rateLimitCache: {
    key: `rate_limit:${modelId}:${apiKeyId}:${window}`
    value: { requestCount: number, tokenCount: number, windowStart: number }
    ttl: window 时长
  }
  
  // 配置缓存 (Memory)
  configCache: {
    providers: Map<string, Provider>
    models: Map<string, Model>
    apiKeys: Map<string, APIKey>
    aggregations: Map<string, AggregationModel>
  }
  
  // 路由状态缓存 (Memory)
  routingCache: {
    key: `routing:${aggregationName}`
    value: { currentIndex: number, lastUsed: number }
  }
}

// 内存缓存实现
class MemoryCache {
  private cache = new Map<string, { value: any, ttl: number, createdAt: number }>()
  
  set(key: string, value: any, ttl: number = 3600000): void {
    this.cache.set(key, {
      value,
      ttl,
      createdAt: Date.now()
    })
  }
  
  get(key: string): any {
    const item = this.cache.get(key)
    if (!item) return null
    
    if (Date.now() - item.createdAt > item.ttl) {
      this.cache.delete(key)
      return null
    }
    
    return item.value
  }
  
  delete(key: string): boolean {
    return this.cache.delete(key)
  }
  
  clear(): void {
    this.cache.clear()
  }
  
  // 定期清理过期数据
  cleanup(): void {
    const now = Date.now()
    for (const [key, item] of this.cache.entries()) {
      if (now - item.createdAt > item.ttl) {
        this.cache.delete(key)
      }
    }
  }
}
```

## 4. 关键流程设计

### 4.1 请求处理流程
```typescript
async function handleRequest(request: Request): Promise<Response> {
  try {
    // 1. 识别请求类型
    const requestType = gateway.identifyRequestType(request.path)
    
    // 2. 转换为统一格式
    const unifiedRequest = await transformService.transformRequestIn(
      request.body, 
      requestType
    )
    
    // 3. 获取聚合模型配置
    const aggregation = await aggregationService.getAggregation(
      unifiedRequest.model
    )
    
    // 4. 智能路由选择
    const selectedPair = await routingService.selectModelApiKeyPair(
      aggregation.name,
      unifiedRequest
    )
    
    // 5. 频率限制检查
    const rateLimitPassed = await rateLimitingService.checkRateLimit(
      selectedPair.modelId,
      selectedPair.apiKeyId,
      unifiedRequest.estimatedTokens
    )
    
    if (!rateLimitPassed) {
      throw new Error('频率限制')
    }
    
    // 6. 转换为目标格式
    const targetRequest = await transformService.transformRequestOut(
      unifiedRequest,
      selectedPair.providerType
    )
    
    // 7. 调用外部API
    const externalResponse = await callExternalAPI(
      selectedPair,
      targetRequest
    )
    
    // 8. 记录使用情况
    await rateLimitingService.recordUsage(
      selectedPair.modelId,
      selectedPair.apiKeyId,
      externalResponse.tokenCount
    )
    
    // 9. 转换响应格式
    const unifiedResponse = await transformService.transformResponseIn(
      externalResponse,
      selectedPair.providerType
    )
    
    const finalResponse = await transformService.transformResponseOut(
      unifiedResponse,
      requestType
    )
    
    return finalResponse
    
  } catch (error) {
    return responseHandler.handleError(error, requestType)
  }
}
```

### 4.2 频率限制算法 (滑动窗口)
```typescript
class SlidingWindowRateLimit {
  async checkLimit(
    modelId: string,
    apiKeyId: string,
    tokenCount: number
  ): Promise<boolean> {
    const model = await modelService.getModel(modelId)
    
    for (const limit of model.rateLimits) {
      const passed = await this.checkWindowLimit(
        modelId,
        apiKeyId,
        limit,
        tokenCount
      )
      
      if (!passed) return false
    }
    
    return true
  }
  
  private async checkWindowLimit(
    modelId: string,
    apiKeyId: string,
    limit: RateLimit,
    newTokenCount: number
  ): Promise<boolean> {
    const cacheKey = this.getCacheKey(modelId, apiKeyId, limit.timeWindow)
    const now = Date.now()
    const windowMs = this.getWindowMs(limit.timeWindow)
    
    // 获取当前窗口数据
    const current = await cache.get(cacheKey) || {
      requestCount: 0,
      tokenCount: 0,
      windowStart: now
    }
    
    // 检查是否需要滑动窗口
    if (now - current.windowStart >= windowMs) {
      current.requestCount = 0
      current.tokenCount = 0
      current.windowStart = now
    }
    
    // 检查限制
    if (limit.requestLimit && current.requestCount >= limit.requestLimit) {
      return false
    }
    
    if (limit.tokenLimit && current.tokenCount + newTokenCount > limit.tokenLimit) {
      return false
    }
    
    return true
  }
}
```

## 5. 部署架构

### 5.1 单体部署
```
┌─────────────────────────────────────┐
│            OneAPI Server            │
├─────────────────────────────────────┤
│              LLMs Lib               │
├─────────────────────────────────────┤
│        SQLite + Memory Cache        │
└─────────────────────────────────────┘
```

## 6. 监控和可观测性

### 6.1 指标监控
- 请求处理延迟
- 吞吐量 (RPS)
- 错误率
- 各提供商API状态
- 频率限制触发次数
- 内存缓存命中率
- 内存使用情况

### 6.2 日志记录
```typescript
interface RequestLog {
  requestId: string
  timestamp: Date
  requestType: string
  aggregationModel: string
  selectedProvider: string
  processingTime: number
  tokenCount: number
  status: 'success' | 'error'
  errorMessage?: string
}
```

### 6.3 健康检查
```typescript
class HealthCheck {
  async checkDatabaseConnection(): Promise<boolean>
  async checkMemoryCache(): Promise<boolean>
  async checkExternalAPIs(): Promise<Record<string, boolean>>
  async checkLLMSLibrary(): Promise<boolean>
  
  async getOverallHealth(): Promise<HealthStatus>
}
```

## 7. 安全设计

### 7.1 API Key 安全
- 数据库存储加密
- 传输过程 HTTP (开发环境)
- 定期轮换机制
- 访问日志记录

### 7.2 访问控制
- API 认证/授权
- 请求签名验证
- IP 白名单 (可选)
- 频率限制防护

### 7.3 数据保护
- 敏感数据脱敏
- 请求日志清理
- 数据传输 (HTTP)
- 错误信息过滤

## 8. 扩展性设计

### 8.1 新提供商接入
1. 在 LLMs 项目中添加新的 Transformer
2. 在 OneAPI 中注册新的提供商类型
3. 无需修改核心业务逻辑

### 8.2 功能模块扩展
- 插件化架构支持
- 中间件机制
- 事件驱动扩展点
- 配置热更新

### 8.3 性能扩展
- 单体架构优化
- 内存缓存优化
- 连接池管理
- 异步处理优化