/**
 * Who answered, and in which role. The portal's proxy puts this header on its answers; the browser compares it with who the
 * cache was filled for. No response body changes.
 */
export const SESSION_HEADER = 'x-mz-session';

export function sessionStamp(userId: string, role: string): string {
  return `${userId}:${role}`;
}

/** True when an answer came for another user (signed in elsewhere in this browser) or another role (changed by the owner). */
export function isSessionChanged(header: string | null | undefined, userId: string, role: string): boolean {
  return typeof header === 'string' && header !== '' && header !== sessionStamp(userId, role);
}
