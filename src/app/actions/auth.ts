"use server";

import { AuthError } from "next-auth";
import { headers } from "next/headers";
import { signIn, signOut } from "@/auth";
import { clientIp } from "@/lib/client-ip";
import { getDb } from "@/lib/db";
import { logger } from "@/lib/logger";
import { hashPassword } from "@/lib/password";
import { limiters, retryMessage } from "@/lib/rate-limit";
import { fieldErrors, formToObject, signInSchema, signUpSchema } from "@/lib/validation";

export interface AuthFormState {
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Echoed back so the form keeps what was typed (never the password). */
  values?: { name?: string; email?: string };
}

function signInError(error: AuthError): string {
  if (error.type === "CredentialsSignin" && (error as { code?: string }).code === "rate_limited") {
    return "Too many sign-in attempts. Try again in a few minutes.";
  }
  if (error.type === "CredentialsSignin") return "Invalid email or password.";
  return "Sign-in failed. Try again.";
}

export async function signInAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const raw = formToObject(form);
  const values = { email: raw.email ?? "" };
  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  try {
    await signIn("credentials", { ...parsed.data, redirectTo: "/projects" });
  } catch (error) {
    if (error instanceof AuthError) return { error: signInError(error), values };
    throw error; // the success redirect is thrown, too
  }
  return {};
}

export async function signUpAction(_prev: AuthFormState, form: FormData): Promise<AuthFormState> {
  const raw = formToObject(form);
  const values = { name: raw.name ?? "", email: raw.email ?? "" };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error), values };
  const { name, email, password } = parsed.data;

  // Per IP only: keying on the email too would let a script sign up unlimited accounts.
  const limit = limiters().signUp.hit(clientIp(await headers()));
  if (!limit.allowed) return { error: retryMessage(limit.retryAfterMs), values };

  const db = getDb();
  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return { fieldErrors: { email: "An account with this email already exists. Sign in instead." }, values };
  }
  const passwordHash = await hashPassword(password);
  try {
    await db.user.create({ data: { name, email, passwordHash } });
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return { fieldErrors: { email: "An account with this email already exists. Sign in instead." }, values };
    }
    throw error;
  }
  logger.info("user signed up");

  try {
    await signIn("credentials", { email, password, redirectTo: "/projects" });
  } catch (error) {
    if (error instanceof AuthError) return { error: signInError(error), values };
    throw error;
  }
  return {};
}

export async function signOutAction(): Promise<void> {
  await signOut({ redirectTo: "/" });
}
