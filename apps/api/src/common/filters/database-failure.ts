import { HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Shared classification of "the database let us down" failures, so every filter
 * that can see one answers with the same status and wording.
 *
 * Prisma reports the underlying Postgres failure as text inside its message,
 * in two different shapes depending on how the query was issued:
 *   ConnectorError(... PostgresError { code: "53000", message: "...", severity: "ERROR" ...})
 *   Raw query failed. Code: `53000`. Message: `ERROR: ...`
 */
const SQLSTATE_PATTERNS = [
  /PostgresError\s*\{\s*code:\s*"([0-9A-Za-z]{5})"/,
  /Code:\s*`([0-9A-Za-z]{5})`/,
];

const PG_MESSAGE_PATTERNS = [
  /PostgresError\s*\{[\s\S]*?message:\s*"([\s\S]*?)",\s*severity:/,
  /Message:\s*`(?:ERROR:\s*)?([\s\S]*?)`/,
];

/** SQLSTATE classes meaning "unreachable or out of capacity": connection, resources, system error. */
const UNAVAILABLE_SQLSTATE_CLASSES = ['08', '53', '58'];
/** admin_shutdown, crash_shutdown, cannot_connect_now. */
const UNAVAILABLE_SQLSTATE_CODES = ['57P01', '57P02', '57P03'];
/** Bad credentials, or a database name that does not exist. */
const MISCONFIGURED_SQLSTATE_CODES = ['28000', '28P01', '3D000'];

/** Socket failures surfaced by `pg` before any SQLSTATE exists. */
const UNAVAILABLE_DRIVER_CODES = [
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'ENOTFOUND',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'EPIPE',
];

const UNAVAILABLE_PRISMA_CODES = [
  'P1001', // Can't reach database server
  'P1002', // Database server timed out
  'P1008', // Operations timed out
  'P1017', // Server closed the connection
  'P2024', // Timed out fetching a connection from the pool
];

const MISCONFIGURED_PRISMA_CODES = [
  'P1000', // Authentication failed
  'P1003', // Database does not exist
  'P1010', // User access denied
  'P1011', // TLS error
];

/**
 * Codes that only *sometimes* mean an outage, so they are classified purely on
 * the Postgres error embedded in the message. P2010 is equally a SQL syntax
 * error, and P2028 is equally ordinary transaction misuse.
 */
const INSPECT_ONLY_PRISMA_CODES = ['P2010', 'P2028'];

/** Prisma codes worth running through this classifier at all. */
export const DATABASE_AVAILABILITY_PRISMA_CODES = new Set([
  ...UNAVAILABLE_PRISMA_CODES,
  ...MISCONFIGURED_PRISMA_CODES,
  ...INSPECT_ONLY_PRISMA_CODES,
]);

/** Pool exhaustion / connect timeouts, which carry no code at all. */
const UNAVAILABLE_MESSAGE_PATTERNS = [
  /connection terminated due to connection timeout/i,
  /timeout exceeded when trying to connect/i,
  /timed out fetching a new connection/i,
  /connection terminated unexpectedly/i,
];

export const RETRY_AFTER_SECONDS = 15;

export type DatabaseFailureClassification = {
  status: HttpStatus;
  error: string;
  message: string;
  retryable: boolean;
};

export const DATABASE_UNAVAILABLE: DatabaseFailureClassification = {
  status: HttpStatus.SERVICE_UNAVAILABLE,
  error: 'Service Unavailable',
  message:
    'The database is temporarily unavailable, so this request could not be completed. Please try again in a few moments.',
  retryable: true,
};

export const DATABASE_MISCONFIGURED: DatabaseFailureClassification = {
  status: HttpStatus.SERVICE_UNAVAILABLE,
  error: 'Service Unavailable',
  message:
    'The service could not connect to its database because of a configuration problem. Please contact your administrator.',
  retryable: false,
};

export const DATABASE_FAILURE_UNCLASSIFIED: DatabaseFailureClassification = {
  status: HttpStatus.INTERNAL_SERVER_ERROR,
  error: 'Internal Server Error',
  message: 'A database error prevented this request from completing.',
  retryable: false,
};

function messageOf(exception: unknown): string {
  if (typeof exception === 'string') {
    return exception;
  }
  const message = (exception as { message?: unknown } | null)?.message;
  return typeof message === 'string' ? message : '';
}

function firstMatch(patterns: RegExp[], message: string): string | undefined {
  for (const pattern of patterns) {
    const match = pattern.exec(message);
    if (match?.[1]) {
      return match[1];
    }
  }
  return undefined;
}

export function extractSqlState(message: string): string | undefined {
  return firstMatch(SQLSTATE_PATTERNS, message);
}

/** Walks the `cause` chain looking for a driver-level code such as ECONNREFUSED. */
function findDriverCode(exception: unknown): string | undefined {
  const seen = new Set<unknown>();
  let current: unknown = exception;

  while (current && typeof current === 'object' && !seen.has(current)) {
    seen.add(current);
    const code = (current as { code?: unknown }).code;
    // Prisma's own P-codes live on the same property; they are handled separately.
    if (typeof code === 'string' && !/^P\d{4}$/.test(code)) {
      return code;
    }
    current = (current as { cause?: unknown }).cause;
  }

  return undefined;
}

/**
 * Returns how to answer when the database itself is the problem, or undefined
 * when the failure says nothing about database availability.
 */
export function classifyDatabaseFailure(
  exception: unknown,
): DatabaseFailureClassification | undefined {
  const message = messageOf(exception);

  const sqlState = extractSqlState(message);
  if (sqlState) {
    if (MISCONFIGURED_SQLSTATE_CODES.includes(sqlState)) {
      return DATABASE_MISCONFIGURED;
    }
    if (
      UNAVAILABLE_SQLSTATE_CODES.includes(sqlState) ||
      UNAVAILABLE_SQLSTATE_CLASSES.includes(sqlState.slice(0, 2))
    ) {
      return DATABASE_UNAVAILABLE;
    }
  }

  const prismaCode = (exception as { code?: unknown } | null)?.code;
  if (typeof prismaCode === 'string') {
    if (MISCONFIGURED_PRISMA_CODES.includes(prismaCode)) {
      return DATABASE_MISCONFIGURED;
    }
    if (UNAVAILABLE_PRISMA_CODES.includes(prismaCode)) {
      return DATABASE_UNAVAILABLE;
    }
  }

  const driverCode = findDriverCode(exception);
  if (driverCode && UNAVAILABLE_DRIVER_CODES.includes(driverCode)) {
    return DATABASE_UNAVAILABLE;
  }

  if (UNAVAILABLE_MESSAGE_PATTERNS.some((pattern) => pattern.test(message))) {
    return DATABASE_UNAVAILABLE;
  }

  if (exception instanceof Prisma.PrismaClientInitializationError) {
    // Initialization never produced a usable connection, whatever the code.
    return DATABASE_UNAVAILABLE;
  }

  return undefined;
}

/**
 * A short, client-safe explanation of a database failure. Prisma's raw message
 * embeds a code frame and absolute source paths, so this returns only the
 * SQLSTATE and the Postgres text rather than the whole message.
 */
export function describeDatabaseFailure(
  exception: unknown,
): string | undefined {
  const message = messageOf(exception);
  const sqlState = extractSqlState(message);
  const pgMessage = firstMatch(PG_MESSAGE_PATTERNS, message);

  if (sqlState || pgMessage) {
    return [sqlState ? `SQLSTATE ${sqlState}` : undefined, pgMessage]
      .filter(Boolean)
      .join(': ');
  }

  const lastLine = message
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .pop();

  return lastLine || (exception as { name?: string } | null)?.name;
}
