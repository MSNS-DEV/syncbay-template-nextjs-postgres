import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { auth } from "@/auth";
import { getDb } from "./db";
import { limiters } from "./rate-limit";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
}

/**
 * The signed-in user, re-read from the database once per request so a
 * session for a deleted account is treated as signed out.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  return getDb().user.findUnique({ where: { id }, select: { id: true, name: true, email: true } });
});

/** For pages: the current user, or a redirect to /sign-in. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}

export class WriteRateLimitError extends Error {
  constructor() {
    super("You are making changes too quickly. Wait a moment and try again.");
  }
}

/** For Server Actions: the current user's id; also applies the per-user write limit. */
export async function requireWriter(): Promise<string> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (!limiters().writes.hit(user.id).allowed) throw new WriteRateLimitError();
  return user.id;
}

/** `notFound()` unless `value` is present: foreign and missing ids look the same. */
export function orNotFound<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) notFound();
  return value;
}
