import bcrypt from "bcryptjs";

export const BCRYPT_COST = 12;

/** Compared against when the email is unknown, so timing does not reveal accounts. */
const DUMMY_HASH = "$2b$12$wiZPWfbub6tu9MJjioOhp.nNZ26l96ateTy3Je9SkuuvOEU0jCFaa";

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST);
}

export async function verifyPassword(password: string, hash: string | null): Promise<boolean> {
  const ok = await bcrypt.compare(password, hash ?? DUMMY_HASH);
  return hash !== null && ok;
}
