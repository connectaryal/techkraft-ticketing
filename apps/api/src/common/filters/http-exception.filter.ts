import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';

interface ErrorResponseBody {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const timestamp = new Date().toISOString();
    const path = request.originalUrl || request.url;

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
      );
      response.status(statusCode).json(body);
      return;
    }

    this.logger.error(
      `Unhandled exception on ${request.method} ${path}`,
      exception instanceof Error ? exception.stack : String(exception),
    );

    const body: ErrorResponseBody = {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'An unexpected error occurred.',
      path,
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
  ): ErrorResponseBody {
    if (typeof exceptionResponse === 'string') {
      return {
        statusCode,
        error: HttpStatus[statusCode] ?? 'Error',
        message: exceptionResponse,
        path,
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
      timestamp,
    };
  }
}
