import { ArgumentsHost, Catch, ExceptionFilter, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import {
  classifyDatabaseFailure,
  describeDatabaseFailure,
  DATABASE_FAILURE_UNCLASSIFIED,
  RETRY_AFTER_SECONDS,
} from './database-failure';
import type { ErrorResponseBody } from './http-exception.filter';

/**
 * Connection-level Prisma failures are neither an HttpException nor a
 * PrismaClientKnownRequestError, so without this filter they fall through to
 * Nest's default handler and the caller only ever sees a bare
 * `500 Internal server error` with nothing to indicate the database is down.
 *
 * Known request errors that signal an outage (P2024, and P2010 raw-query
 * failures) are handled by PrismaExceptionFilter via the same classifier.
 */
export type DatabaseException =
  | Prisma.PrismaClientInitializationError
  | Prisma.PrismaClientUnknownRequestError
  | Prisma.PrismaClientRustPanicError;

@Catch(
  Prisma.PrismaClientInitializationError,
  Prisma.PrismaClientUnknownRequestError,
  Prisma.PrismaClientRustPanicError,
)
export class DatabaseExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DatabaseExceptionFilter.name);

  catch(exception: DatabaseException, host: ArgumentsHost) {
    if (host.getType() !== 'http') {
      this.logger.error(
        `Database failure outside an HTTP context: ${exception?.message}`,
        exception?.stack,
      );
      return;
    }

    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const { status, error, message, retryable } =
      classifyDatabaseFailure(exception) ?? DATABASE_FAILURE_UNCLASSIFIED;
    const detail =
      process.env.NODE_ENV === 'production'
        ? undefined
        : describeDatabaseFailure(exception);
    const correlationId =
      (request.headers['x-correlation-id'] as string) || undefined;

    this.logger.error(
      `Database failure on [${request.method}] ${request.url} - ${status} ${error}` +
        (detail ? ` (${detail})` : ''),
      exception?.stack,
    );

    if (response.headersSent) {
      return;
    }

    if (retryable) {
      response.setHeader('Retry-After', String(RETRY_AFTER_SECONDS));
    }

    const body: ErrorResponseBody = {
      statusCode: status,
      error,
      message,
      timestamp: new Date().toISOString(),
      path: request.url,
      ...(correlationId ? { correlationId } : {}),
      ...(detail ? { detail } : {}),
    };

    response.status(status).json(body);
  }
}
