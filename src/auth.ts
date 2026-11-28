import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { getDb } from "@/lib/db";
import { clientIp } from "@/lib/client-ip";
import { logger } from "@/lib/logger";
import { verifyPassword } from "@/lib/password";
import { authKey, emailKey, limiters } from "@/lib/rate-limit";
import { signInSchema } from "@/lib/validation";

export class RateLimitedSignIn extends CredentialsSignin {
  code = "rate_limited";
}

declare module "next-auth" {
  interface Session {
    user: { id: string; name: string; email: string };
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // The app runs behind the Syncbay edge / a reverse proxy; trust its Host header.
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: "/sign-in" },
  logger: {
    error: (error) => logger.error("auth error", { err: error }),
    warn: (code) => logger.warn("auth warning", { code }),
    debug: () => {},
  },
  providers: [
    Credentials({
      credentials: { email: { type: "email" }, password: { type: "password" } },
      // Runs for the sign-in Server Action and for direct POSTs to
      // /api/auth/callback/credentials, so the rate limit lives here.
      async authorize(raw, request) {
        const parsed = signInSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;
        const key = authKey(clientIp(request.headers), email);
        const limit = limiters().signIn.hit(key);
        const account = limiters().signInAccount.hit(emailKey(email));
        if (!limit.allowed || !account.allowed) {
          logger.warn("sign-in rate limited", { retryAfterMs: limit.retryAfterMs });
          throw new RateLimitedSignIn();
        }
        const user = await getDb().user.findUnique({
          where: { email },
          select: { id: true, name: true, email: true, passwordHash: true },
        });
        const ok = await verifyPassword(password, user?.passwordHash ?? null);
        if (!user || !ok) return null;
        limiters().signIn.reset(key);
        limiters().signInAccount.reset(emailKey(email));
        return { id: user.id, name: user.name, email: user.email };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user?.id) token.sub = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
