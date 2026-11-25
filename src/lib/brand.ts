/** Branding from env: BRAND_NAME, BRAND_LOGO_URL, BRAND_PRIMARY. */
export interface Brand {
  name: string;
  logoUrl: string | null;
  primary: string;
}

export const DEFAULT_PRIMARY = "#06b6d4";

export function readBrand(env: Record<string, string | undefined> = process.env): Brand {
  const name = env.BRAND_NAME?.trim().slice(0, 60) || "Syncbay";
  const primary = /^#(?:[0-9a-fA-F]{3}){1,2}$/.test(env.BRAND_PRIMARY?.trim() ?? "")
    ? env.BRAND_PRIMARY!.trim()
    : DEFAULT_PRIMARY;
  let logoUrl: string | null = null;
  const rawLogo = env.BRAND_LOGO_URL?.trim();
  if (rawLogo) {
    try {
      const url = new URL(rawLogo, "http://local.invalid");
      if (url.protocol === "https:" || url.protocol === "http:") logoUrl = rawLogo;
    } catch {
      logoUrl = null;
    }
  }
  return { name, logoUrl, primary };
}

/** `:root` rules for the brand variables; values are validated, so they are safe in CSS. */
export function brandCss(brand: Brand): string {
  return `:root{--brand-primary:${brand.primary};--brand-contrast:${contrastText(brand.primary)};--brand-name:${JSON.stringify(brand.name).replace(/</g, "\\3c ")}}`;
}

/** Black or white, whichever reads better on `hex` (WCAG relative luminance). */
export function contrastText(hex: string): "#000000" | "#ffffff" {
  let h = hex.replace("#", "");
  if (h.length === 3) h = h.replace(/./g, (c) => c + c);
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Contrast with black is (L + 0.05) / 0.05, with white 1.05 / (L + 0.05).
  return (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05) ? "#000000" : "#ffffff";
}
