import { describe, expect, it } from "vitest";
import { brandCss, contrastText, readBrand } from "@/lib/brand";
import { clientIp } from "@/lib/client-ip";
import { withPoolLimit } from "@/lib/db";
import { buildCsp } from "@/proxy";

describe("readBrand", () => {
  it("uses Syncbay defaults", () => {
    expect(readBrand({})).toEqual({ name: "Syncbay", logoUrl: null, primary: "#06b6d4" });
  });

  it("accepts valid values and rejects unsafe ones", () => {
    expect(readBrand({ BRAND_NAME: "Acme", BRAND_PRIMARY: "#ff0000", BRAND_LOGO_URL: "https://x.test/l.png" })).toEqual(
      {
        name: "Acme",
        primary: "#ff0000",
        logoUrl: "https://x.test/l.png",
      },
    );
    expect(readBrand({ BRAND_PRIMARY: "red;}body{display:none" }).primary).toBe("#06b6d4");
    expect(readBrand({ BRAND_LOGO_URL: "javascript:alert(1)" }).logoUrl).toBeNull();
  });

  it("escapes the name inside CSS", () => {
    const css = brandCss(readBrand({ BRAND_NAME: 'Evil</style><script>"' }));
    expect(css).not.toContain("</style>");
    expect(css).toContain("--brand-primary:#06b6d4");
  });

  it("picks readable text on the brand colour", () => {
    expect(contrastText("#06b6d4")).toBe("#000000");
    expect(contrastText("#1e3a8a")).toBe("#ffffff");
    expect(contrastText("#fff")).toBe("#000000");
  });
});

describe("withPoolLimit", () => {
  it("adds connection_limit=5 unless set", () => {
    expect(withPoolLimit("postgresql://u:p@h:5432/db")).toBe("postgresql://u:p@h:5432/db?connection_limit=5");
    expect(withPoolLimit("postgresql://u:p@h/db?connection_limit=9")).toBe("postgresql://u:p@h/db?connection_limit=9");
  });
});

describe("clientIp", () => {
  it("uses the right-most X-Forwarded-For hop", () => {
    // The right-most hop is the one the nearest proxy appended; earlier hops are client-supplied.
    expect(clientIp(new Headers({ "x-forwarded-for": "10.0.0.1, 203.0.113.7" }))).toBe("203.0.113.7");
    expect(clientIp(new Headers({ "x-forwarded-for": "spoofed, 198.51.100.9 " }))).toBe("198.51.100.9");
    expect(clientIp(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

describe("buildCsp", () => {
  it("is strict in production", () => {
    const csp = buildCsp("abc", false);
    expect(csp).toContain("script-src 'self' 'nonce-abc' 'strict-dynamic'");
    expect(csp).toContain("style-src 'self' 'nonce-abc'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain("unsafe-eval");
    expect(csp).not.toContain("unsafe-inline");
  });
});
