export type ProviderType = 'openai' | 'anthropic' | 'gemini';

export type RequestType = 'openai' | 'anthropic' | 'gemini';

export type RoutingStrategy = 'round_robin' | 'priority';

export type TimeWindow = '1min' | '1hour' | '1day' | '1month';

export interface Provider {
  id: string;
  name: string;
  type: ProviderType;
  baseUrl?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Model {
  id: string;
  name: string;
  providerId: string;
  contextSize: number;
  rateLimits: RateLimit[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface RateLimit {
  id: string;
  modelId: string;
  timeWindow: TimeWindow;
  requestLimit?: number;
  tokenLimit?: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface APIKey {
  id: string;
  name: string;
  keyHash: string;
  providerId: string;
  isActive: boolean;
  lastUsed?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface AggregationModel {
  id: string;
  name: string;
  modelApiKeyPairs: ModelApiKeyPair[];
  routingStrategy: RoutingStrategy;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface ModelApiKeyPair {
  id: string;
  aggregationId: string;
  modelId: string;
  apiKeyId: string;
  priority: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface UsageRecord {
  id: string;
  modelId: string;
  apiKeyId: string;
  requestCount: number;
  tokenCount: number;
  windowStart: Date;
  windowDuration: TimeWindow;
  updatedAt: Date;
}

export interface UnifiedRequest {
  model: string;
  messages: Message[];
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  stream?: boolean;
  estimatedTokens?: number;
  metadata?: Record<string, any>;
}

export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string | ContentPart[];
}

export interface ContentPart {
  type: 'text' | 'image';
  text?: string;
  image?: {
    url?: string;
    data?: string;
    mimeType?: string;
  };
}

export interface UnifiedResponse {
  id: string;
  model: string;
  choices: Choice[];
  usage: Usage;
  created: number;
  object: string;
}

export interface Choice {
  index: number;
  message: Message;
  finishReason: string | null;
}

export interface Usage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface CacheItem<T = any> {
  value: T;
  ttl: number;
  createdAt: number;
}

export interface HealthStatus {
  status: 'healthy' | 'unhealthy' | 'degraded';
  services: Record<string, boolean>;
  timestamp: Date;
}

export interface RequestLog {
  requestId: string;
  timestamp: Date;
  requestType: RequestType;
  aggregationModel: string;
  selectedProvider: string;
  processingTime: number;
  tokenCount: number;
  status: 'success' | 'error';
  errorMessage?: string;
}

export interface ConfigOptions {
  database: {
    path: string;
  };
  server: {
    port: number;
    host: string;
  };
  cache: {
    cleanupInterval: number;
    defaultTtl: number;
  };
  rateLimiting: {
    syncInterval: number;
  };
}