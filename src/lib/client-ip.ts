/**
 * Client IP for rate limiting, from proxy headers.
 *
 * The right-most X-Forwarded-For entry is the address seen by the proxy
 * closest to the app (Cloudflare appends the real client IP; cloudflared
 * passes it through). Earlier entries are whatever the client sent, so using
 * the first one would let anyone pick their own rate-limit key.
 */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const hops = forwarded
      .split(",")
      .map((hop) => hop.trim())
      .filter(Boolean);
    const last = hops.at(-1);
    if (last) return last.slice(0, 64);
  }
  return headers.get("x-real-ip")?.trim().slice(0, 64) || "unknown";
}
