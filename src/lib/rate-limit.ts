/**
 * In-memory sliding-window rate limiter (sliding log). Good for a single
 * instance; swap the Map for Redis when running several replicas.
 */
export interface LimitResult {
  allowed: boolean;
  remaining: number;
  /** Milliseconds until the next attempt is allowed (0 when allowed). */
  retryAfterMs: number;
}

export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly maxKeys = 10_000,
  ) {}

  /** Records an attempt for `key` and says whether it is within the limit. */
  hit(key: string, now = Date.now()): LimitResult {
    const windowStart = now - this.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((t) => t > windowStart);
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return { allowed: false, remaining: 0, retryAfterMs: recent[0]! + this.windowMs - now };
    }
    recent.push(now);
    this.hits.delete(key); // re-insert so Map order tracks recency
    this.hits.set(key, recent);
    this.evict();
    return { allowed: true, remaining: this.limit - recent.length, retryAfterMs: 0 };
  }

  /** Forgets a key, e.g. after a successful sign-in. */
  reset(key: string): void {
    this.hits.delete(key);
  }

  private evict(): void {
    while (this.hits.size > this.maxKeys) {
      const oldest = this.hits.keys().next().value;
      if (oldest === undefined) break;
      this.hits.delete(oldest);
    }
  }
}

/** Key for auth limiters: client IP + normalised email. */
export function authKey(ip: string, email: string): string {
  return `${ip}|${emailKey(email)}`;
}

/** Key for the per-account limiter: the normalised email alone, whatever the IP. */
export function emailKey(email: string): string {
  return email.trim().toLowerCase();
}

const globalForLimits = globalThis as unknown as {
  __limiters?: {
    signIn: SlidingWindowLimiter;
    signInAccount: SlidingWindowLimiter;
    signUp: SlidingWindowLimiter;
    writes: SlidingWindowLimiter;
  };
};

/**
 * Process-wide limiters: 5 sign-ins / 15 min per IP + email, 20 sign-ins / 15 min
 * per email from any IP (so rotating IPs cannot brute-force one account),
 * 5 sign-ups / hour per IP (whatever the email), 120 writes / min per user.
 */
export function limiters() {
  globalForLimits.__limiters ??= {
    signIn: new SlidingWindowLimiter(5, 15 * 60_000),
    signInAccount: new SlidingWindowLimiter(20, 15 * 60_000),
    signUp: new SlidingWindowLimiter(5, 60 * 60_000),
    writes: new SlidingWindowLimiter(120, 60_000),
  };
  return globalForLimits.__limiters;
}

export function retryMessage(retryAfterMs: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterMs / 60_000));
  return `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
