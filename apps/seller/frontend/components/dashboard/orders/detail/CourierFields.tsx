// Moved from app/(dashboard)/s/[storeId]/orders/[id]/page.tsx (S13-B3); the code is unchanged.

import { COURIER_MAX, COURIER_OPTIONS, OTHER_COURIER, TRACKING_MAX, URL_MAX, type CourierFormValues, type FieldErrors } from "./courier-form";

const FIELD_CLASS = "h-11 w-full rounded-md border border-input bg-transparent px-2 text-sm sm:h-9";

export function FieldError({ message }: { message?: string }) {
  return message ? <span className="text-xs text-destructive">{message}</span> : null;
}

/** Courier select (with "Other" text), tracking number and tracking link. Shared by the dispatch and edit dialogs. */
export function CourierFields({
  values,
  errors,
  disabled,
  onChange,
}: {
  values: CourierFormValues;
  errors: FieldErrors;
  disabled: boolean;
  onChange: (next: CourierFormValues) => void;
}) {
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Courier</span>
        <select
          value={values.choice}
          onChange={(event) => onChange({ ...values, choice: event.target.value })}
          disabled={disabled}
          className={FIELD_CLASS}
          aria-invalid={errors.courier ? true : undefined}
        >
          {COURIER_OPTIONS.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
      {values.choice === OTHER_COURIER ? (
        <label className="flex flex-col gap-1">
          <span className="font-medium">Courier name</span>
          <input
            value={values.otherName}
            onChange={(event) => onChange({ ...values, otherName: event.target.value })}
            maxLength={COURIER_MAX}
            disabled={disabled}
            className={FIELD_CLASS}
            aria-invalid={errors.courier ? true : undefined}
          />
        </label>
      ) : null}
      <FieldError message={errors.courier} />
      <label className="flex flex-col gap-1">
        <span className="font-medium">Tracking number</span>
        <input
          value={values.trackingNumber}
          onChange={(event) => onChange({ ...values, trackingNumber: event.target.value })}
          maxLength={TRACKING_MAX}
          disabled={disabled}
          required
          className={`${FIELD_CLASS} font-mono`}
          aria-invalid={errors.trackingNumber ? true : undefined}
        />
        <FieldError message={errors.trackingNumber} />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-medium">
          Tracking link <span className="font-normal text-muted-foreground">(optional)</span>
        </span>
        <input
          type="url"
          inputMode="url"
          value={values.trackingUrl}
          onChange={(event) => onChange({ ...values, trackingUrl: event.target.value })}
          maxLength={URL_MAX}
          placeholder="https://"
          disabled={disabled}
          className={FIELD_CLASS}
          aria-invalid={errors.trackingUrl ? true : undefined}
        />
        <FieldError message={errors.trackingUrl} />
      </label>
    </>
  );
}
