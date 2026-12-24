/**
 * The condition that lets a lookup use an index which is partial on { $type: 'string' }: { idempotencyKey, ...isText('idempotencyKey') }.
 * Mongo uses such an index only when the query itself has the $type condition. An equality with a text is not enough, and the lookup then
 * reads every record of the store: 5,000 orders on each checkout of a big store (BUG-S16-076). It never changes which records match a text.
 */
export function isText(field: string): { $and: Array<Record<string, { $type: 'string' }>> } {
  return { $and: [{ [field]: { $type: 'string' } }] };
}
