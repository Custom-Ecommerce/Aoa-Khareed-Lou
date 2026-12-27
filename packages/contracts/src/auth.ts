import { z } from 'zod';
import { objectIdSchema } from './object-id';
import { USER_ROLES } from './user';
import { passwordSchema } from './account';
import { PASSWORD_WEAKNESS_ISSUE, passwordWeakness } from './password-rules';
import { hasVisibleText } from './visible-text';

/** The session user as /api/users/me and the login and signup responses return it (id, not _id). */
export const sessionUserSchema = z.object({
  id: objectIdSchema,
  name: z.string().min(1),
  email: z.string().min(3),
  role: z.enum(USER_ROLES),
  store: objectIdSchema.nullable(),
});

export const loginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const signupRequestSchema = z.object({
  name: z.string().min(1).max(120).refine(hasVisibleText, 'Enter your name.'),
  email: z.string().email(),
  // Sprint 4 EP-08: the one shared rule (account.ts), the same 8-character minimum as before plus a 128 maximum.
  password: passwordSchema,
  // Sprint 8 (S8-B5): a referral code (?ref=) and a phone for the self-referral check. Deliberately unchecked here: a bad value is ignored, never a 400.
  ref: z.unknown().optional(),
  phone: z.unknown().optional(),
}).superRefine((value, context) => {
  // Sprint 17 (decision 6): the account's own address is no password. The other requests do not carry the email; their routes check it.
  if (passwordWeakness(value.password, value.email) === 'email') context.addIssue({ code: 'custom', path: ['password'], message: PASSWORD_WEAKNESS_ISSUE.email });
});

export const authResponseSchema = z.object({
  token: z.string().min(1),
  user: sessionUserSchema,
});

export const signupResponseSchema = z.object({
  success: z.literal(true),
  token: z.string().min(1),
  user: sessionUserSchema,
});

export type SessionUser = z.infer<typeof sessionUserSchema>;
export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type SignupRequest = z.infer<typeof signupRequestSchema>;
export type AuthResponse = z.infer<typeof authResponseSchema>;
export type SignupResponse = z.infer<typeof signupResponseSchema>;
