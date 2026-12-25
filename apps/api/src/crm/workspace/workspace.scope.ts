import type { AuthenticatedUser } from '../../core/auth/auth.types';

/** Roles that see every record in the tenant rather than only their own. */
const TEAM_WIDE_ROLES = ['owner', 'admin', 'manager', 'sales manager'];

/**
 * An agent's workspace shows only the records they own; managers, admins and
 * owners see the whole team. Mirrors the ownership rule already enforced by
 * assertEntityOwnership on writes, applied here to reads.
 */
export function seesWholeTeam(user: AuthenticatedUser): boolean {
  return (user.roles ?? []).some((role) =>
    TEAM_WIDE_ROLES.includes(role.trim().toLowerCase()),
  );
}

/**
 * Owner filter for lead-shaped queries. Returns an empty object for team-wide
 * roles so the caller can spread it into a `where` clause unconditionally.
 */
export function leadOwnerScope(user: AuthenticatedUser): { ownerId?: string } {
  return seesWholeTeam(user) ? {} : { ownerId: user.id };
}

/** Start of the current day in server-local time. */
export function startOfDay(now: Date): Date {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Exclusive end of the current day in server-local time. */
export function endOfDay(now: Date): Date {
  const d = startOfDay(now);
  d.setDate(d.getDate() + 1);
  return d;
}

/** Whole minutes between two instants, floored at zero. */
export function minutesBetween(from: Date, to: Date): number {
  return Math.max(0, Math.floor((to.getTime() - from.getTime()) / 60_000));
}
