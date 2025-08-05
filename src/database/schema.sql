-- OneAPI 数据库模式
-- 创建时间: 2025-01-XX
-- 版本: 1.0.0

-- 启用外键约束
PRAGMA foreign_keys = ON;

-- 提供商表
CREATE TABLE IF NOT EXISTS providers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL CHECK (type IN ('openai', 'anthropic', 'gemini')),
  base_url TEXT,
  is_active INTEGER DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 模型表
CREATE TABLE IF NOT EXISTS models (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  context_size INTEGER DEFAULT 4096 CHECK (context_size > 0),
  is_active INTEGER DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE,
  UNIQUE (name, provider_id)
);

-- 频率限制表
CREATE TABLE IF NOT EXISTS rate_limits (
  id TEXT PRIMARY KEY,
  model_id TEXT NOT NULL,
  time_window TEXT NOT NULL CHECK (time_window IN ('1min', '1hour', '1day', '1month')),
  request_limit INTEGER CHECK (request_limit > 0),
  token_limit INTEGER CHECK (token_limit > 0),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (model_id) REFERENCES models(id) ON DELETE CASCADE,
  UNIQUE (model_id, time_window),
  CHECK (request_limit IS NOT NULL OR token_limit IS NOT NULL)
);

-- API Key 表
CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  key_hash TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  is_active INTEGER DEFAULT 1 CHECK (is_active IN (0, 1)),
  last_used DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (provider_id) REFERENCES providers(id) ON DELETE CASCADE,
  UNIQUE (name, provider_id)
);

-- 聚合模型表
CREATE TABLE IF NOT EXISTS aggregation_models (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  routing_strategy TEXT DEFAULT 'round_robin' CHECK (routing_strategy IN ('round_robin', 'priority')),
  is_active INTEGER DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 模型-APIKey 关联表
CREATE TABLE IF NOT EXISTS model_apikey_pairs (
  id TEXT PRIMARY KEY,
  aggregation_id TEXT NOT NULL,
  model_id TEXT NOT NULL,
  api_key_id TEXT NOT NULL,
  priority INTEGER DEFAULT 0 CHECK (priority >= 0),
  is_active INTEGER DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (aggregation_id) REFERENCES aggregation_models(id) ON DELETE CASCADE,
  FOREIGN KEY (model_id) REFERENCES models(id) ON DELETE CASCADE,
  FOREIGN KEY (api_key_id) REFERENCES api_keys(id) ON DELETE CASCADE,
  UNIQUE (aggregation_id, model_id, api_key_id)
);

-- 使用统计表
CREATE TABLE IF NOT EXISTS usage_records (
  id TEXT PRIMARY KEY,
  model_id TEXT NOT NULL,
  api_key_id TEXT NOT NULL,
  request_count INTEGER DEFAULT 0 CHECK (request_count >= 0),
  token_count INTEGER DEFAULT 0 CHECK (token_count >= 0),
  window_start DATETIME NOT NULL,
  window_duration TEXT NOT NULL CHECK (window_duration IN ('1min', '1hour', '1day', '1month')),
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (model_id) REFERENCES models(id) ON DELETE CASCADE,
  FOREIGN KEY (api_key_id) REFERENCES api_keys(id) ON DELETE CASCADE,
  UNIQUE (model_id, api_key_id, window_start, window_duration)
);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_providers_type ON providers(type);
CREATE INDEX IF NOT EXISTS idx_providers_active ON providers(is_active);

CREATE INDEX IF NOT EXISTS idx_models_provider_id ON models(provider_id);
CREATE INDEX IF NOT EXISTS idx_models_active ON models(is_active);
CREATE INDEX IF NOT EXISTS idx_models_name ON models(name);

CREATE INDEX IF NOT EXISTS idx_rate_limits_model_id ON rate_limits(model_id);
CREATE INDEX IF NOT EXISTS idx_rate_limits_window ON rate_limits(time_window);

CREATE INDEX IF NOT EXISTS idx_api_keys_provider_id ON api_keys(provider_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_active ON api_keys(is_active);

CREATE INDEX IF NOT EXISTS idx_aggregation_models_active ON aggregation_models(is_active);
CREATE INDEX IF NOT EXISTS idx_aggregation_models_name ON aggregation_models(name);

CREATE INDEX IF NOT EXISTS idx_model_apikey_pairs_aggregation_id ON model_apikey_pairs(aggregation_id);
CREATE INDEX IF NOT EXISTS idx_model_apikey_pairs_model_id ON model_apikey_pairs(model_id);
CREATE INDEX IF NOT EXISTS idx_model_apikey_pairs_api_key_id ON model_apikey_pairs(api_key_id);
CREATE INDEX IF NOT EXISTS idx_model_apikey_pairs_active ON model_apikey_pairs(is_active);

CREATE INDEX IF NOT EXISTS idx_usage_records_model_api_key ON usage_records(model_id, api_key_id);
CREATE INDEX IF NOT EXISTS idx_usage_records_window ON usage_records(window_start, window_duration);
CREATE INDEX IF NOT EXISTS idx_usage_records_updated_at ON usage_records(updated_at);

-- 创建触发器以自动更新 updated_at 字段
CREATE TRIGGER IF NOT EXISTS update_providers_updated_at
  AFTER UPDATE ON providers
  FOR EACH ROW
  WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE providers SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_models_updated_at
  AFTER UPDATE ON models
  FOR EACH ROW
  WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE models SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_rate_limits_updated_at
  AFTER UPDATE ON rate_limits
  FOR EACH ROW
  WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE rate_limits SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_api_keys_updated_at
  AFTER UPDATE ON api_keys
  FOR EACH ROW
  WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE api_keys SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_aggregation_models_updated_at
  AFTER UPDATE ON aggregation_models
  FOR EACH ROW
  WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE aggregation_models SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_model_apikey_pairs_updated_at
  AFTER UPDATE ON model_apikey_pairs
  FOR EACH ROW
  WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE model_apikey_pairs SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;

CREATE TRIGGER IF NOT EXISTS update_usage_records_updated_at
  AFTER UPDATE ON usage_records
  FOR EACH ROW
  WHEN NEW.updated_at = OLD.updated_at
BEGIN
  UPDATE usage_records SET updated_at = CURRENT_TIMESTAMP WHERE id = NEW.id;
END;