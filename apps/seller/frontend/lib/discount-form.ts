/** The reading and writing of the discount code form (sales tools). */

type Messages = Array<{ message?: string }>;

/** Why the server refused: the message about the field first, then the general one. */
export function discountErrorText(body: unknown, fallback: string): string {
  const data = body as { details?: unknown; issues?: Messages; errors?: Messages; error?: unknown } | null;
  const details = Array.isArray(data?.details) ? (data.details as Messages) : undefined;
  return details?.[0]?.message ?? data?.issues?.[0]?.message ?? data?.errors?.[0]?.message ?? (typeof data?.error === "string" ? data.error : fallback);
}
