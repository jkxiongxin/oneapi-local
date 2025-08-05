import { Request, Response, NextFunction } from 'express';
import { APIError } from './error-handler';

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  const apiKey = req.headers['x-api-key'] as string;
  
  // 跳过健康检查和管理端点的认证
  if (req.path === '/health' || req.path.startsWith('/admin')) {
    next();
    return;
  }

  // 检查 Authorization header (Bearer token)
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    if (isValidToken(token)) {
      // 将用户信息添加到请求对象
      (req as any).user = { token };
      next();
      return;
    }
  }

  // 检查 x-api-key header
  if (apiKey && isValidApiKey(apiKey)) {
    (req as any).user = { apiKey };
    next();
    return;
  }

  // 认证失败
  throw new APIError(
    'Authentication required',
    401,
    'authentication_error',
    'missing_api_key'
  );
}

/**
 * 验证 Bearer token
 */
function isValidToken(token: string): boolean {
  // 这里应该实现真实的 token 验证逻辑
  // 例如 JWT 验证、数据库查询等
  
  // 临时实现：简单检查 token 格式
  return token.length >= 32 && /^[a-zA-Z0-9-_]+$/.test(token);
}

/**
 * 验证 API key
 */
function isValidApiKey(apiKey: string): boolean {
  // 这里应该实现真实的 API key 验证逻辑
  // 例如数据库查询、哈希验证等
  
  // 临时实现：简单检查 API key 格式
  return apiKey.length >= 20 && /^sk-[a-zA-Z0-9]+$/.test(apiKey);
}

/**
 * 可选的认证中间件（某些端点可能不需要认证）
 */
export function optionalAuthMiddleware(req: Request, res: Response, next: NextFunction): void {
  try {
    authMiddleware(req, res, next);
  } catch (error) {
    // 忽略认证错误，继续处理请求
    next();
  }
}