/**
 * Sprint 15 phase 11 (CO-195): the phone apps' API is OFF unless MOBILE_API_ENABLED is exactly "true". Every handler under app/api/admin/mobile asks this first, so
 * with the switch off it answers 404 before any secret, body or database is read. Read on every request.
 */
export function mobileApiOff(): Response | null {
  if (process.env.MOBILE_API_ENABLED === 'true') return null;
  return Response.json({ errors: [{ message: 'Not found' }] }, { status: 404, headers: { 'Cache-Control': 'no-store' } });
}
