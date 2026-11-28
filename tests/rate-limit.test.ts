import { describe, expect, it } from "vitest";
import { authKey, emailKey, limiters, retryMessage, SlidingWindowLimiter } from "@/lib/rate-limit";

describe("SlidingWindowLimiter", () => {
  it("allows up to the limit inside the window, then blocks", () => {
    const limiter = new SlidingWindowLimiter(3, 1000);
    expect(limiter.hit("k", 0)).toMatchObject({ allowed: true, remaining: 2 });
    expect(limiter.hit("k", 10)).toMatchObject({ allowed: true, remaining: 1 });
    expect(limiter.hit("k", 20)).toMatchObject({ allowed: true, remaining: 0 });
    expect(limiter.hit("k", 30)).toEqual({ allowed: false, remaining: 0, retryAfterMs: 970 });
  });

  it("slides: old hits fall out of the window", () => {
    const limiter = new SlidingWindowLimiter(2, 1000);
    limiter.hit("k", 0);
    limiter.hit("k", 500);
    expect(limiter.hit("k", 900).allowed).toBe(false);
    expect(limiter.hit("k", 1001).allowed).toBe(true); // the hit at 0 expired
    expect(limiter.hit("k", 1200).allowed).toBe(false);
  });

  it("blocked attempts do not extend the window", () => {
    const limiter = new SlidingWindowLimiter(1, 1000);
    limiter.hit("k", 0);
    for (let t = 100; t < 1000; t += 100) expect(limiter.hit("k", t).allowed).toBe(false);
    expect(limiter.hit("k", 1000).allowed).toBe(true);
  });

  it("keeps keys independent and can reset one", () => {
    const limiter = new SlidingWindowLimiter(1, 1000);
    limiter.hit("a", 0);
    expect(limiter.hit("b", 0).allowed).toBe(true);
    expect(limiter.hit("a", 1).allowed).toBe(false);
    limiter.reset("a");
    expect(limiter.hit("a", 2).allowed).toBe(true);
  });

  it("evicts the least recently used keys beyond maxKeys", () => {
    const limiter = new SlidingWindowLimiter(1, 10_000, 2);
    limiter.hit("a", 0);
    limiter.hit("b", 0);
    limiter.hit("c", 0); // evicts "a"
    expect(limiter.hit("a", 1).allowed).toBe(true);
    expect(limiter.hit("c", 1).allowed).toBe(false);
  });
});

describe("authKey", () => {
  it("combines IP and normalised email", () => {
    expect(authKey("1.2.3.4", "  Ada@Example.com ")).toBe("1.2.3.4|ada@example.com");
  });
});

describe("limiters", () => {
  it("caps sign-ins per account even when the IP changes on every attempt", () => {
    const { signIn, signInAccount } = limiters();
    let blocked = 0;
    for (let i = 0; i < 25; i++) {
      const ipOk = signIn.hit(authKey(`10.0.${i}.1`, "victim@example.com")).allowed;
      const accountOk = signInAccount.hit(emailKey("Victim@Example.com")).allowed;
      if (!ipOk || !accountOk) blocked++;
    }
    expect(blocked).toBe(5);
  });
});

describe("retryMessage", () => {
  it("rounds up to whole minutes", () => {
    expect(retryMessage(1)).toBe("Too many attempts. Try again in 1 minute.");
    expect(retryMessage(61_000)).toBe("Too many attempts. Try again in 2 minutes.");
  });
});
