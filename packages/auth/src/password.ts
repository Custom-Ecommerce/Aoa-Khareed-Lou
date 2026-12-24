import bcrypt from 'bcryptjs';

const SALT_ROUNDS = 10;

/**
 * BUG-S16-074: bcryptjs reads a broken half of an emoji (a lone surrogate) in an endless loop until the server has no memory left. No keyboard makes one,
 * but a request can carry it, so it becomes the replacement sign before the library sees it. Every other text stays as it is.
 */
const wellFormed = (password: string): string => password.replace(/\p{Surrogate}/gu, '\uFFFD');

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(wellFormed(password), SALT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(wellFormed(password), hash);
}
