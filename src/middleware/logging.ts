import { Request, Response, NextFunction } from 'express';

export interface HTTPRequestLog {
  timestamp: string;
  method: string;
  url: string;
  userAgent?: string;
  ip: string;
  requestId: string;
  duration?: number;
  statusCode?: number;
  responseSize?: number;
  error?: string;
}

export function loggingMiddleware(req: Request, res: Response, next: NextFunction): void {
  const startTime = Date.now();
  const requestId = generateRequestId();
  
  // 添加请求 ID 到请求对象
  (req as any).requestId = requestId;
  
  // 创建基础日志对象
  const logData: HTTPRequestLog = {
    timestamp: new Date().toISOString(),
    method: req.method,
    url: req.url,
    userAgent: req.headers['user-agent'],
    ip: getClientIP(req),
    requestId
  };

  // 记录请求开始
  console.log('Request started:', JSON.stringify({
    ...logData,
    headers: sanitizeHeaders(req.headers),
    body: sanitizeBody(req.body)
  }));

  // 监听响应完成
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    
    const responseLog: HTTPRequestLog = {
      ...logData,
      duration,
      statusCode: res.statusCode,
      responseSize: res.get('content-length') ? parseInt(res.get('content-length')!) : undefined
    };

    console.log('Request completed:', JSON.stringify(responseLog));
  });

  // 监听响应错误
  res.on('error', (error) => {
    const duration = Date.now() - startTime;
    
    const errorLog: HTTPRequestLog = {
      ...logData,
      duration,
      statusCode: res.statusCode,
      error: error.message
    };

    console.error('Request error:', JSON.stringify(errorLog));
  });

  next();
}

/**
 * 生成请求 ID
 */
function generateRequestId(): string {
  return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * 获取客户端 IP 地址
 */
function getClientIP(req: Request): string {
  return (
    req.headers['x-forwarded-for'] as string ||
    req.headers['x-real-ip'] as string ||
    req.connection.remoteAddress ||
    req.socket.remoteAddress ||
    'unknown'
  );
}

/**
 * 清理敏感的请求头
 */
function sanitizeHeaders(headers: any): any {
  const sanitized = { ...headers };
  
  // 移除敏感信息
  const sensitiveHeaders = [
    'authorization',
    'x-api-key',
    'cookie',
    'x-auth-token'
  ];
  
  for (const header of sensitiveHeaders) {
    if (sanitized[header]) {
      sanitized[header] = '[REDACTED]';
    }
  }
  
  return sanitized;
}

/**
 * 清理敏感的请求体
 */
function sanitizeBody(body: any): any {
  if (!body || typeof body !== 'object') {
    return body;
  }
  
  const sanitized = { ...body };
  
  // 移除或截断敏感字段
  const sensitiveFields = [
    'api_key',
    'apiKey',
    'password',
    'token',
    'secret'
  ];
  
  for (const field of sensitiveFields) {
    if (sanitized[field]) {
      sanitized[field] = '[REDACTED]';
    }
  }
  
  // 截断过长的消息内容（用于日志可读性）
  if (sanitized.messages && Array.isArray(sanitized.messages)) {
    sanitized.messages = sanitized.messages.map((msg: any) => {
      if (msg.content && typeof msg.content === 'string' && msg.content.length > 200) {
        return {
          ...msg,
          content: msg.content.substring(0, 200) + '...[TRUNCATED]'
        };
      }
      return msg;
    });
  }
  
  return sanitized;
}