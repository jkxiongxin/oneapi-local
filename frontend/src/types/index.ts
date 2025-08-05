// 通用类型定义

export interface ApiResponse<T = any> {
  success: boolean
  data?: T
  error?: string
  message?: string
  total?: number
  details?: any
}

export interface PaginationParams {
  page?: number
  size?: number
  sort?: string
  order?: 'asc' | 'desc'
}

export interface ListResponse<T> {
  items: T[]
  total: number
  page: number
  size: number
}

// 提供商相关类型
export interface Provider {
  id: string
  name: string
  type: 'openai' | 'anthropic' | 'gemini'
  baseUrl?: string
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateProviderRequest {
  name: string
  type: 'openai' | 'anthropic' | 'gemini'
  baseUrl?: string
}

export interface UpdateProviderRequest {
  name?: string
  type?: 'openai' | 'anthropic' | 'gemini'
  baseUrl?: string
  isActive?: boolean
}

export interface ProviderTestResult {
  success: boolean
  response?: any
  error?: string
  latency?: number
}

export interface ProviderStats {
  totalProviders: number
  activeProviders: number
  providersByType: Record<string, number>
  totalRequests: number
  averageLatency: number
}

// 模型相关类型
export interface RateLimit {
  id: string
  modelId: string
  timeWindow: '1min' | '1hour' | '1day' | '1month'
  requestLimit?: number
  tokenLimit?: number
  createdAt: string
  updatedAt: string
}

export interface Model {
  id: string
  name: string
  providerId: string
  provider?: Provider
  contextSize: number
  rateLimits: RateLimit[]
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateModelRequest {
  name: string
  providerId: string
  contextSize?: number
  rateLimits?: Omit<RateLimit, 'id' | 'modelId' | 'createdAt' | 'updatedAt'>[]
}

export interface UpdateModelRequest {
  name?: string
  providerId?: string
  contextSize?: number
  isActive?: boolean
}

export interface CreateRateLimitRequest {
  timeWindow: '1min' | '1hour' | '1day' | '1month'
  requestLimit?: number
  tokenLimit?: number
}

export interface ModelStats {
  totalModels: number
  activeModels: number
  modelsByProvider: Record<string, number>
  averageContextSize: number
}

// API密钥相关类型
export interface APIKey {
  id: string
  name: string
  providerId: string
  provider?: Provider
  isActive: boolean
  lastUsed?: string
  createdAt: string
  updatedAt: string
  // 注意：实际的key值不会在前端显示
}

export interface CreateAPIKeyRequest {
  name: string
  key: string
  providerId: string
}

export interface UpdateAPIKeyRequest {
  name?: string
  key?: string
  providerId?: string
  isActive?: boolean
}

export interface APIKeyTestResult {
  success: boolean
  response?: any
  error?: string
  latency?: number
}

export interface APIKeyUsageStats {
  totalRequests: number
  totalTokens: number
  currentPeriodRequests: number
  currentPeriodTokens: number
  lastUsed?: string
  windows: Record<string, {
    requests: number
    tokens: number
    windowStart: string
  }>
}

export interface APIKeyStats {
  totalAPIKeys: number
  activeAPIKeys: number
  apiKeysByProvider: Record<string, number>
  totalUsage: number
}

// 聚合模型相关类型
export interface ModelApiKeyPair {
  id: string
  aggregationId: string
  modelId: string
  apiKeyId: string
  model?: Model
  apiKey?: APIKey
  priority: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface AggregationModel {
  id: string
  name: string
  routingStrategy: 'round_robin' | 'priority'
  modelApiKeyPairs: ModelApiKeyPair[]
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface CreateAggregationRequest {
  name: string
  routingStrategy?: 'round_robin' | 'priority'
  modelApiKeyPairs?: Omit<ModelApiKeyPair, 'id' | 'aggregationId' | 'createdAt' | 'updatedAt'>[]
}

export interface UpdateAggregationRequest {
  routingStrategy?: 'round_robin' | 'priority'
  isActive?: boolean
}

export interface AddModelApiKeyPairRequest {
  modelId: string
  apiKeyId: string
  priority?: number
}

export interface UpdateModelApiKeyPairRequest {
  modelId?: string
  apiKeyId?: string
  priority?: number
}

export interface AggregationHealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy'
  totalPairs: number
  availablePairs: number
  unavailablePairs: number
  details: Array<{
    pairId: string
    modelName: string
    apiKeyName: string
    status: 'available' | 'rate_limited' | 'error'
    reason?: string
  }>
  lastCheck: string
}

export interface AggregationStats {
  totalAggregations: number
  activeAggregations: number
  totalPairs: number
  activePairs: number
  routingStrategies: Record<string, number>
}

// 使用统计相关类型
export interface UsageRecord {
  id: string
  modelId: string
  apiKeyId: string
  model?: Model
  apiKey?: APIKey
  requestCount: number
  tokenCount: number
  windowStart: string
  windowDuration: string
  updatedAt: string
}

export interface CurrentUsage {
  modelId: string
  apiKeyId: string
  windows: Record<string, {
    requests: number
    tokens: number
    windowStart: string
    windowEnd: string
    limit?: {
      requestLimit?: number
      tokenLimit?: number
    }
  }>
}

export interface UsageStats {
  totalRequests: number
  totalTokens: number
  activeModels: number
  activeAPIKeys: number
  topModels: Array<{
    modelId: string
    modelName: string
    requests: number
    tokens: number
  }>
  topAPIKeys: Array<{
    apiKeyId: string
    apiKeyName: string
    requests: number
    tokens: number
  }>
  periodStats: Record<string, {
    requests: number
    tokens: number
  }>
}

export interface UsageTrends {
  timeRange: {
    start: string
    end: string
  }
  granularity: 'hour' | 'day' | 'week' | 'month'
  data: Array<{
    timestamp: string
    requests: number
    tokens: number
    uniqueModels: number
    uniqueAPIKeys: number
  }>
}

// 系统健康相关类型
export interface HealthStatus {
  status: 'healthy' | 'degraded' | 'unhealthy' | 'critical'
  timestamp: string
  version?: string
  uptime?: number
  checks?: Record<string, any>
}

export interface SystemInfo {
  nodeVersion: string
  platform: string
  arch: string
  uptime: number
  memory: {
    rss: number
    heapTotal: number
    heapUsed: number
    external: number
    arrayBuffers: number
  }
  cpu: {
    user: number
    system: number
  }
  pid: number
  environment: string
  timestamp: string
}

export interface PerformanceMetrics {
  memory: {
    rss: number
    heapTotal: number
    heapUsed: number
    external: number
    arrayBuffers: number
  }
  cpu: {
    user: number
    system: number
  }
  uptime: number
  eventLoopDelay?: number
  gc?: any
  activeHandles: number
  activeRequests: number
  timestamp: string
}

// 系统配置相关类型
export interface SystemConfig {
  server: {
    port: number
    host: string
    nodeEnv: string
  }
  database: {
    path: string
    connectionTimeout: number
    queryTimeout: number
  }
  cache: {
    cleanupInterval: number
    defaultTtl: number
    maxSize: number
  }
  rateLimiting: {
    syncInterval: number
    cleanupInterval: number
    defaultWindow: string
  }
  logging: {
    level: string
    enableRequestLogging: boolean
    enableErrorLogging: boolean
  }
  security: {
    enableAuth: boolean
    jwtSecret: string | null
    apiKeyHeader: string
  }
  features: {
    enableHealthCheck: boolean
    enableMetrics: boolean
    enableSwaggerDocs: boolean
  }
}

// 应用状态相关类型
export interface AppState {
  initialized: boolean
  loading: boolean
  sidebarCollapsed: boolean
  theme: 'light' | 'dark' | 'auto'
  locale: 'zh-CN' | 'en-US'
}

// 路由相关类型
export interface RouteMetaCustom {
  title?: string
  icon?: string
  hidden?: boolean
  breadcrumb?: boolean
  activeMenu?: string
}

// 表格相关类型
export interface TableColumn {
  prop: string
  label: string
  width?: string | number
  minWidth?: string | number
  fixed?: boolean | 'left' | 'right'
  sortable?: boolean | 'custom'
  filterable?: boolean
  formatter?: (row: any, column: any, cellValue: any, index: number) => string
  type?: 'selection' | 'index' | 'expand'
}

export interface TablePagination {
  currentPage: number
  pageSize: number
  total: number
  pageSizes: number[]
  layout: string
}