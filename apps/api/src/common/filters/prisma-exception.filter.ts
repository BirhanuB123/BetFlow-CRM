import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import {
  classifyDatabaseFailure,
  describeDatabaseFailure,
  DATABASE_AVAILABILITY_PRISMA_CODES,
  RETRY_AFTER_SECONDS,
} from './database-failure';

@Catch(Prisma.PrismaClientKnownRequestError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(exception: Prisma.PrismaClientKnownRequestError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    // Pool timeouts and raw-query failures arrive as known request errors but
    // really mean the database is unreachable; answer 503, not a generic 500.
    if (
      DATABASE_AVAILABILITY_PRISMA_CODES.has(exception.code) &&
      this.handleAsDatabaseFailure(exception, request, response)
    ) {
      return;
    }

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = 'A database error occurred';
    let error = 'Internal Server Error';

    switch (exception.code) {
      case 'P2002': {
        status = HttpStatus.CONFLICT;
        const target =
          (exception.meta?.target as string[])?.join(', ') || 'field';
        message = `A record with this ${target} already exists.`;
        error = 'Conflict';
        break;
      }
      case 'P2025': {
        status = HttpStatus.NOT_FOUND;
        message = 'The requested record was not found in the database.';
        error = 'Not Found';
        break;
      }
      case 'P2003': {
        status = HttpStatus.BAD_REQUEST;
        const fieldName =
          (exception.meta?.field_name as string) || 'related entity';
        message = `Invalid reference for ${fieldName}. Referenced record does not exist.`;
        error = 'Bad Request';
        break;
      }
      default: {
        this.logger.error(
          `Unhandled Prisma Error [${exception.code}]: ${exception.message}`,
          exception.stack,
        );
        message =
          process.env.NODE_ENV === 'production'
            ? 'Database operation failed'
            : `Database operation failed [code: ${exception.code}]`;
        break;
      }
    }

    const correlationId =
      (request.headers['x-correlation-id'] as string) || undefined;

    this.logger.warn(
      `Prisma Error [${exception.code}] on [${request.method}] ${request.url}: ${message}`,
    );

    response.status(status).json({
      statusCode: status,
      error,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
      ...(correlationId ? { correlationId } : {}),
    });
  }

  /**
   * Answers with the shared database-outage response when the error turns out
   * to be an availability problem. Returns false when it is an ordinary query
   * error (a P2010 SQL syntax mistake, say) that the normal mapping should own.
   */
  private handleAsDatabaseFailure(
    exception: Prisma.PrismaClientKnownRequestError,
    request: Request,
    response: Response,
  ): boolean {
    const classification = classifyDatabaseFailure(exception);
    if (!classification) {
      return false;
    }

    const { status, error, message, retryable } = classification;
    const detail =
      process.env.NODE_ENV === 'production'
        ? undefined
        : describeDatabaseFailure(exception);
    const correlationId =
      (request.headers['x-correlation-id'] as string) || undefined;

    this.logger.error(
      `Database failure [${exception.code}] on [${request.method}] ${request.url} - ${status} ${error}` +
        (detail ? ` (${detail})` : ''),
      exception.stack,
    );

    if (response.headersSent) {
      return true;
    }

    if (retryable) {
      response.setHeader('Retry-After', String(RETRY_AFTER_SECONDS));
    }

    response.status(status).json({
      statusCode: status,
      error,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
      ...(correlationId ? { correlationId } : {}),
      ...(detail ? { detail } : {}),
    });

    return true;
  }
}
