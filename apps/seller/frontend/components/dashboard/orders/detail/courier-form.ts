// Moved from app/(dashboard)/s/[storeId]/orders/[id]/page.tsx (S13-B3); the code is unchanged.

import type { DashboardOrderDetail } from "@markaz/contracts";

// EP-02 OB-4: courier and tracking. The list matches COURIERS in @markaz/contracts (types-only import here); "Other" lets
// the seller type any courier name. The limits match the transition and tracking request schemas.
export const COURIER_OPTIONS = ["TCS", "Leopards", "M&P", "Trax", "PostEx", "BlueEx", "Call Courier", "Pakistan Post", "Other"] as const;
export const OTHER_COURIER = "Other";
const COURIER_MIN = 2;
export const COURIER_MAX = 40;
export const TRACKING_MAX = 60;
export const URL_MAX = 500;
export const NOTE_MAX = 500;
const HTTP_URL = /^https?:\/\//i;

export type TrackingFieldName = "courier" | "trackingNumber" | "trackingUrl" | "note";
export type FieldErrors = Partial<Record<TrackingFieldName, string>>;

export interface CourierFormValues {
  choice: string;
  otherName: string;
  trackingNumber: string;
  trackingUrl: string;
}

export function courierFormFrom(order: DashboardOrderDetail | null): CourierFormValues {
  const courier = order?.courier ?? "";
  const known = (COURIER_OPTIONS as readonly string[]).includes(courier) && courier !== OTHER_COURIER;
  return {
    choice: courier === "" ? COURIER_OPTIONS[0] : known ? courier : OTHER_COURIER,
    otherName: courier !== "" && !known ? courier : "",
    trackingNumber: order?.trackingNumber ?? "",
    trackingUrl: order?.trackingUrl ?? "",
  };
}

export const courierOf = (values: CourierFormValues): string => (values.choice === OTHER_COURIER ? values.otherName.trim() : values.choice);

/** The same rules the server applies, checked first so the seller sees them next to the field. */
export function checkCourierForm(values: CourierFormValues): FieldErrors {
  const errors: FieldErrors = {};
  const courier = courierOf(values);
  if (courier.length < COURIER_MIN || courier.length > COURIER_MAX) errors.courier = `Enter the courier name (${COURIER_MIN} to ${COURIER_MAX} characters).`;
  const tracking = values.trackingNumber.trim();
  if (tracking.length < 1 || tracking.length > TRACKING_MAX) errors.trackingNumber = `Enter the tracking number (up to ${TRACKING_MAX} characters).`;
  const url = values.trackingUrl.trim();
  if (url !== "" && (!HTTP_URL.test(url) || url.length > URL_MAX)) errors.trackingUrl = "The tracking link must start with http:// or https://.";
  return errors;
}

/** The field a 400 names (the proxy keeps the backend's errors in details), with its message. */
export async function readFieldError(res: Response): Promise<{ field: TrackingFieldName | null; message: string }> {
  const data = (await res.json().catch(() => null)) as { error?: string; details?: Array<{ field?: string | null; message?: string }> } | null;
  const first = Array.isArray(data?.details) ? data?.details[0] : undefined;
  const field = first?.field;
  const known = field === "courier" || field === "trackingNumber" || field === "trackingUrl" || field === "note";
  return { field: known ? field : null, message: first?.message ?? data?.error ?? "Check the details and try again." };
}
