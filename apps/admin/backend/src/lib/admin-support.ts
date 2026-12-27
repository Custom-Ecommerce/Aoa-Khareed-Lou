import mongoose from 'mongoose';
import { adminDeviceDetails, AdminHttpError } from '@/lib/admin-auth';
import { readAdminBody } from '@/lib/admin-account';
import { loadPeople } from '@/lib/admin-people';
import { contactHandlingUpdateSchema, contactListQuerySchema, ticketListQuerySchema, ticketReplySchema, ticketStatusUpdateSchema } from '@/lib/admin-support-contracts';
import { readAdminQuery } from '@/lib/admin-payouts';
import { NO_STORE } from '@/lib/admin-session';
import { listPlatformContact, listSupportTickets, readPlatformContact, readSupportTicket, replySupportTicket, setPlatformContactStatus, setSupportTicketStatus } from '@/lib/seller-moderation-client';
import { writeAuditLog } from '@/lib/workspace';

/**
 * Sprint 7 (S7-B4, D-093): the admin console's support inbox. The tickets and the platform's contact messages live in the SELLER database, so every call is one
 * signed call to the seller backend (seller-moderation-client.ts). What this backend adds is the capability check (the route files: tickets.read, tickets.reply,
 * contact.read) and the ADMIN audit entry for a reply and for a status change (of a ticket, and since Sprint 17 of a contact message). The seller backend does the compare-and-set on the revision and emails the
 * seller on a reply. A message a seller or a shopper typed is plain text here: this layer never turns it into markup.
 *
 * Capabilities (packages/auth admin-levels): tickets.read, tickets.reply and contact.read belong to owner and customer_support; finance and operations hold none.
 */
export const supportSteps = {
  listTickets: listSupportTickets,
  readTicket: readSupportTicket,
  reply: replySupportTicket,
  setStatus: setSupportTicketStatus,
  listContact: listPlatformContact,
  readContact: readPlatformContact,
  setContactStatus: setPlatformContactStatus,
  audit: writeAuditLog as unknown as (action: string, entity: string, entityId: string, actorId: string, details: Record<string, unknown>) => Promise<unknown>,
};

const notFound = (what: string): AdminHttpError => new AdminHttpError(404, what + ' not found');

async function auditQuietly(action: string, entity: string, entityId: string, adminId: string, details: Record<string, unknown>): Promise<void> {
  try {
    await supportSteps.audit(action, entity, entityId, adminId, { ...details, at: new Date().toISOString() });
  } catch (err) {
    console.error('[admin-backend] could not write a support audit entry', { action, error: err instanceof Error ? err.message.slice(0, 200) : 'unknown' });
  }
}

type Ctx = { params: Promise<{ id: string }> };

/** GET /api/admin/tickets?status&page&limit */
export async function listTicketsFor(request: Request, userId: string): Promise<Response> {
  const query = readAdminQuery(request, ticketListQuerySchema);
  return Response.json(await supportSteps.listTickets(userId, query), { status: 200, headers: NO_STORE });
}

/** GET /api/admin/tickets/:id */
export async function readTicketFor(_request: Request, context: Ctx, userId: string): Promise<Response> {
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) throw notFound('Ticket');
  return Response.json(await supportSteps.readTicket(userId, id), { status: 200, headers: NO_STORE });
}

/** POST /api/admin/tickets/:id/reply { revision, text }. The seller backend writes the message and emails the seller; the audit entry holds the ids, never the text. */
export async function replyTicketFor(request: Request, context: Ctx, userId: string): Promise<Response> {
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) throw notFound('Ticket');
  const body = await readAdminBody(request, ticketReplySchema);
  const answer = await supportSteps.reply(userId, { id, revision: body.revision, text: body.text });
  await auditQuietly('ticket.reply', 'ticket', id, userId, { revision: body.revision + 1, length: body.text.length, ...adminDeviceDetails(request) });
  return Response.json(answer, { status: 200, headers: NO_STORE });
}

/** POST /api/admin/tickets/:id/status { revision, status } (open, answered or closed). */
export async function statusTicketFor(request: Request, context: Ctx, userId: string): Promise<Response> {
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) throw notFound('Ticket');
  const body = await readAdminBody(request, ticketStatusUpdateSchema);
  const answer = await supportSteps.setStatus(userId, { id, revision: body.revision, status: body.status });
  await auditQuietly('ticket.status', 'ticket', id, userId, { status: body.status, revision: body.revision + 1, ...adminDeviceDetails(request) });
  return Response.json(answer, { status: 200, headers: NO_STORE });
}

/** Adds the name of the admin who handled each message. A removed account, or a lookup that fails, gives null: the message itself is always shown. */
async function withHandlerNames(messages: unknown[]): Promise<Array<Record<string, unknown>>> {
  const rows = messages as Array<Record<string, unknown>>;
  const handlerOf = (row: Record<string, unknown>): string | null => (typeof row.handledBy === 'string' ? row.handledBy : null);
  const people = await loadPeople(rows.map(handlerOf)).catch((err: unknown) => {
    console.error('[admin-backend] could not read who handled a contact message', { error: err instanceof Error ? err.name : 'unknown' });
    return null;
  });
  return rows.map((row) => ({ ...row, handledByName: people?.get(handlerOf(row) ?? '')?.name ?? null }));
}

async function contactAnswer(answer: Record<string, unknown>): Promise<Response> {
  const [message] = await withHandlerNames([answer.message ?? {}]);
  return Response.json({ ...answer, message }, { status: 200, headers: NO_STORE });
}

/** GET /api/admin/contact-messages?status&page&limit: the PLATFORM contact messages only (status open or handled), with the count of each. */
export async function listContactFor(request: Request, userId: string): Promise<Response> {
  const query = readAdminQuery(request, contactListQuerySchema);
  const answer = await supportSteps.listContact(userId, query);
  return Response.json({ ...answer, docs: await withHandlerNames(Array.isArray(answer.docs) ? answer.docs : []) }, { status: 200, headers: NO_STORE });
}

/** GET /api/admin/contact-messages/:id */
export async function readContactFor(_request: Request, context: Ctx, userId: string): Promise<Response> {
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) throw notFound('Message');
  return contactAnswer(await supportSteps.readContact(userId, id));
}

/** POST /api/admin/contact-messages/:id/status { revision, status, note? } (open or handled). The audit entry says from what to what, never the note. */
export async function statusContactFor(request: Request, context: Ctx, userId: string): Promise<Response> {
  const { id } = await context.params;
  if (!mongoose.isValidObjectId(id)) throw notFound('Message');
  const body = await readAdminBody(request, contactHandlingUpdateSchema);
  const answer = await supportSteps.setContactStatus(userId, { id, ...body });
  const handled = body.status === 'handled';
  // The write only passes from the other state, so the state before is known.
  await auditQuietly(handled ? 'contact.handled' : 'contact.reopened', 'contactMessage', id, userId, { before: { status: handled ? 'open' : 'handled' }, after: { status: body.status }, revision: body.revision + 1, ...adminDeviceDetails(request) });
  return contactAnswer(answer);
}
