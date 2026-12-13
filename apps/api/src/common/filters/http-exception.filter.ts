import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { logStructuredEvent } from '../logging/structured-logger.js';
import type { RequestWithId } from '../middleware/security-and-correlation.middleware.js';

interface ErrorResponseBody {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  requestId?: string;
  timestamp: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<RequestWithId>();

    const timestamp = new Date().toISOString();
    const path = request.originalUrl || request.url;
    const requestId = request.requestId;

    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null &&
        'database' in exceptionResponse
      ) {
        response.status(statusCode).json(exceptionResponse);
        return;
      }

      const body = this.formatHttpException(
        statusCode,
        exceptionResponse,
        exception.message,
        path,
        timestamp,
        requestId,
      );
      if (statusCode >= 500) {
        logStructuredEvent(this.logger, 'error', 'api.http_error', {
          requestId,
          method: request.method,
          path,
          statusCode,
        });
      }
      response.status(statusCode).json(body);
      return;
    }

    logStructuredEvent(this.logger, 'error', 'api.unhandled_exception', {
      requestId,
      method: request.method,
      path,
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      errorName: exception instanceof Error ? exception.name : 'UnknownError',
    });

    const body: ErrorResponseBody = {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'An unexpected error occurred.',
      path,
      requestId,
      timestamp,
    };

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(body);
  }

  private formatHttpException(
    statusCode: number,
    exceptionResponse: string | object,
    fallbackMessage: string,
    path: string,
    timestamp: string,
    requestId?: string,
  ): ErrorResponseBody {
    if (typeof exceptionResponse === 'string') {
      return {
        statusCode,
        error: HttpStatus[statusCode] ?? 'Error',
        message: exceptionResponse,
        path,
        requestId,
        timestamp,
      };
    }

    const record = exceptionResponse as {
      error?: string;
      message?: string | string[];
    };

    return {
      statusCode,
      error: record.error ?? HttpStatus[statusCode] ?? 'Error',
      message: record.message ?? fallbackMessage,
      path,
      requestId,
      timestamp,
    };
  }
}
