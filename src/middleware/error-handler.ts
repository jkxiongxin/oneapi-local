import { Request, Response, NextFunction } from 'express';

export interface ErrorResponse {
  error: {
    message: string;
    type: string;
    code?: string;
    details?: any;
  };
}

export class APIError extends Error {
  public statusCode: number;
  public type: string;
  public code?: string;
  public details?: any;

  constructor(
    message: string, 
    statusCode: number = 500, 
    type: string = 'api_error',
    code?: string,
    details?: any
  ) {
    super(message);
    this.name = 'APIError';
    this.statusCode = statusCode;
    this.type = type;
    this.code = code;
    this.details = details;
  }
}

export function errorHandler(
  error: Error | APIError,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  console.error('Error occurred:', {
    message: error.message,
    stack: error.stack,
    url: req.url,
    method: req.method,
    body: req.body,
    headers: req.headers
  });

  // 如果是自定义 API 错误
  if (error instanceof APIError) {
    const response: ErrorResponse = {
      error: {
        message: error.message,
        type: error.type,
        code: error.code,
        details: error.details
      }
    };
    
    res.status(error.statusCode).json(response);
    return;
  }

  // 处理常见的 Node.js 错误
  if (error.name === 'ValidationError') {
    res.status(400).json({
      error: {
        message: 'Validation failed',
        type: 'validation_error',
        details: error.message
      }
    });
    return;
  }

  if (error.name === 'UnauthorizedError') {
    res.status(401).json({
      error: {
        message: 'Unauthorized',
        type: 'authentication_error'
      }
    });
    return;
  }

  if (error.message.includes('timeout')) {
    res.status(408).json({
      error: {
        message: 'Request timeout',
        type: 'timeout_error'
      }
    });
    return;
  }

  if (error.message.includes('rate limit')) {
    res.status(429).json({
      error: {
        message: 'Rate limit exceeded',
        type: 'rate_limit_exceeded'
      }
    });
    return;
  }

  // 默认错误响应
  res.status(500).json({
    error: {
      message: 'Internal server error',
      type: 'internal_error'
    }
  });
}