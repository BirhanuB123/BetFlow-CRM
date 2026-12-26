import { ArgumentsHost, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DatabaseExceptionFilter } from './database-exception.filter';
import { PrismaExceptionFilter } from './prisma-exception.filter';

/** The real shape Prisma produces for a connector failure, including its code frame. */
function connectorError(sqlState: string, pgMessage: string) {
  return new Prisma.PrismaClientUnknownRequestError(
    `\nInvalid \`.findFirst()\` invocation in\nC:\\app\\src\\thing.ts:41:4\n\n  40 prisma.user\n→ 41   .findFirst(\nError occurred during query execution:\nConnectorError(ConnectorError { user_facing_error: None, kind: QueryError(PostgresError { code: "${sqlState}", message: "${pgMessage}", severity: "ERROR", detail: None, column: None, hint: None }), transient: false })`,
    { clientVersion: '6.12.0' },
  );
}

describe('DatabaseExceptionFilter', () => {
  let filter: DatabaseExceptionFilter;
  let status: jest.Mock;
  let json: jest.Mock;
  let setHeader: jest.Mock;
  let host: ArgumentsHost;

  beforeEach(() => {
    filter = new DatabaseExceptionFilter();
    json = jest.fn();
    status = jest.fn().mockReturnValue({ json });
    setHeader = jest.fn();

    const response = { status, json, setHeader, headersSent: false };
    const request = { method: 'POST', url: '/api/auth/login', headers: {} };

    host = {
      getType: () => 'http',
      switchToHttp: () => ({
        getResponse: () => response,
        getRequest: () => request,
      }),
    } as unknown as ArgumentsHost;

    jest.spyOn(filter['logger'], 'error').mockImplementation(() => undefined);
  });

  function body() {
    return json.mock.calls[0][0];
  }

  it('maps an over-quota database to 503 rather than a bare 500', () => {
    filter.catch(
      connectorError(
        '53000',
        'Your account or project has exceeded the quota. Upgrade your plan to increase limits.',
      ),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
    expect(body().message).toMatch(/temporarily unavailable/i);
    expect(body().message).not.toMatch(/internal server error/i);
    expect(setHeader).toHaveBeenCalledWith('Retry-After', '15');
  });

  it('maps connection-class SQLSTATEs to 503', () => {
    filter.catch(connectorError('08006', 'connection failure'), host);
    expect(status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
  });

  it('reports bad credentials as a configuration problem, not a retryable outage', () => {
    filter.catch(
      connectorError('28P01', 'password authentication failed for user'),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
    expect(body().message).toMatch(/configuration problem/i);
    expect(setHeader).not.toHaveBeenCalled();
  });

  it('treats pool connect timeouts as unavailable even with no code', () => {
    filter.catch(
      new Prisma.PrismaClientUnknownRequestError(
        'Connection terminated due to connection timeout',
        { clientVersion: '6.12.0' },
      ),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
  });

  it('falls back to a clear 500 for an unclassified database error', () => {
    filter.catch(
      connectorError('42601', 'syntax error at or near "slect"'),
      host,
    );

    expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
    expect(body().message).toMatch(/database error/i);
  });

  it('exposes the underlying cause outside production without leaking the code frame', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';

    filter.catch(connectorError('53000', 'exceeded the quota'), host);

    expect(body().detail).toBe('SQLSTATE 53000: exceeded the quota');
    expect(body().detail).not.toMatch(/findFirst|\\app\\src/);

    process.env.NODE_ENV = previous;
  });

  it('omits the cause in production', () => {
    const previous = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';

    filter.catch(connectorError('53000', 'exceeded the quota'), host);

    expect(body().detail).toBeUndefined();

    process.env.NODE_ENV = previous;
  });

  it('includes the request path and a timestamp', () => {
    filter.catch(connectorError('53000', 'exceeded the quota'), host);

    expect(body().path).toBe('/api/auth/login');
    expect(body().timestamp).toBeDefined();
  });

  it('does not try to write an HTTP response for a websocket failure', () => {
    const wsHost = {
      getType: () => 'ws',
    } as unknown as ArgumentsHost;

    filter.catch(connectorError('53000', 'exceeded the quota'), wsHost);

    expect(status).not.toHaveBeenCalled();
  });

  describe('known request errors routed through PrismaExceptionFilter', () => {
    let prismaFilter: PrismaExceptionFilter;

    beforeEach(() => {
      prismaFilter = new PrismaExceptionFilter();
      jest
        .spyOn(prismaFilter['logger'], 'error')
        .mockImplementation(() => undefined);
      jest
        .spyOn(prismaFilter['logger'], 'warn')
        .mockImplementation(() => undefined);
    });

    /** `$queryRaw` wraps the Postgres failure in a different message shape. */
    function rawQueryError(sqlState: string, pgMessage: string) {
      return new Prisma.PrismaClientKnownRequestError(
        `Raw query failed. Code: \`${sqlState}\`. Message: \`ERROR: ${pgMessage}\``,
        { code: 'P2010', clientVersion: '6.12.0' },
      );
    }

    it('maps a raw query that failed because the database is down to 503', () => {
      prismaFilter.catch(
        rawQueryError(
          '53000',
          'Your account or project has exceeded the quota.',
        ),
        host,
      );

      expect(status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
      expect(body().message).toMatch(/temporarily unavailable/i);
    });

    it('maps a connection pool timeout to 503', () => {
      prismaFilter.catch(
        new Prisma.PrismaClientKnownRequestError(
          'Timed out fetching a new connection from the connection pool.',
          { code: 'P2024', clientVersion: '6.12.0' },
        ),
        host,
      );

      expect(status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
      expect(setHeader).toHaveBeenCalledWith('Retry-After', '15');
    });

    it('leaves a raw query SQL syntax error on the normal 500 mapping', () => {
      prismaFilter.catch(
        rawQueryError('42601', 'syntax error at or near "slect"'),
        host,
      );

      expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(body().message).not.toMatch(/temporarily unavailable/i);
    });

    it('still maps a unique constraint violation to 409', () => {
      prismaFilter.catch(
        new Prisma.PrismaClientKnownRequestError(
          'Unique constraint failed on the fields: (`email`)',
          {
            code: 'P2002',
            clientVersion: '6.12.0',
            meta: { target: ['email'] },
          },
        ),
        host,
      );

      expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
      expect(body().message).toMatch(/already exists/i);
    });

    it('still maps a missing record to 404', () => {
      prismaFilter.catch(
        new Prisma.PrismaClientKnownRequestError('Record not found', {
          code: 'P2025',
          clientVersion: '6.12.0',
        }),
        host,
      );

      expect(status).toHaveBeenCalledWith(HttpStatus.NOT_FOUND);
    });
  });
});
