import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import type { ErrorResponseBody } from './http-exception.filter';

/**
 * Last-resort filter so an unhandled error can never reach Nest's default
 * handler and answer with a bare `500 Internal server error`.
 *
 * ORDERING: Nest reverses the global filter list, so the filter registered
 * FIRST is evaluated LAST. This one catches everything, so it must stay first
 * in the `useGlobalFilters(...)` call or it will swallow the narrower filters.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    // The app also runs WebSocket gateways, whose exceptions reach global
    // filters too but have no HTTP response to write to.
    if (host.getType() !== 'http') {
      this.logger.error(
        `Unhandled exception outside an HTTP context: ${this.describe(exception)}`,
        exception instanceof Error ? exception.stack : undefined,
      );
      return;
    }

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // Defensive: if the filters are ever reordered, an HttpException that lands
    // here should still keep its own status rather than become a 500.
    const isHttpException = exception instanceof HttpException;
    const status = isHttpException
      ? exception.getStatus()
      : HttpStatus.INTERNAL_SERVER_ERROR;

    const message = isHttpException
      ? exception.message
      : 'An unexpected error occurred while processing this request.';

    const correlationId =
      (request.headers['x-correlation-id'] as string) || undefined;
    const detail =
      !isHttpException && process.env.NODE_ENV !== 'production'
        ? this.describe(exception)
        : undefined;

    this.logger.error(
      `Unhandled exception on [${request.method}] ${request.url} - ${status}`,
      exception instanceof Error ? exception.stack : undefined,
    );

    if (response.headersSent) {
      return;
    }

    const body: ErrorResponseBody = {
      statusCode: status,
      error: HttpStatus[status] || 'Internal Server Error',
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
      ...(correlationId ? { correlationId } : {}),
      ...(detail ? { detail } : {}),
    };

    response.status(status).json(body);
  }

  private describe(exception: unknown): string {
    if (exception instanceof Error) {
      return `${exception.name}: ${exception.message}`;
    }
    if (typeof exception === 'string') {
      return exception;
    }
    try {
      return JSON.stringify(exception);
    } catch {
      return 'Non-serializable exception';
    }
  }
}
