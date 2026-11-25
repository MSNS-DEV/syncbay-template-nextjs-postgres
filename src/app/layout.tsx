import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { signOutAction } from "@/app/actions/auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { brandCss, readBrand } from "@/lib/brand";
import { getCurrentUser } from "@/lib/session";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const brand = readBrand();
  return {
    title: { default: `${brand.name} Tasks`, template: `%s · ${brand.name} Tasks` },
    description: "A team task board built with Next.js 16 and PostgreSQL.",
  };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafa" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

// Applies the saved theme (or the OS preference) before first paint.
const THEME_SCRIPT = `(function(){try{var s=localStorage.getItem("theme");var d=s?s==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;var e=document.documentElement;e.classList.toggle("dark",d);e.dataset.theme=d?"dark":"light"}catch(_){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const brand = readBrand();
  const user = await getCurrentUser();

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <style nonce={nonce} dangerouslySetInnerHTML={{ __html: brandCss(brand) }} />
      </head>
      <body className="flex min-h-screen flex-col font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2 focus:text-zinc-900"
        >
          Skip to content
        </a>
        <header className="border-b border-zinc-200 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/80">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link href={user ? "/projects" : "/"} className="flex items-center gap-2 text-lg font-bold">
              {brand.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element -- external, operator-provided logo
                <img src={brand.logoUrl} alt="" width={28} height={28} className="h-7 w-7 rounded" />
              ) : (
                <span aria-hidden="true" className="inline-block h-7 w-7 rounded-lg bg-brand" />
              )}
              <span>{brand.name}</span>
              <span className="font-normal text-zinc-500 dark:text-zinc-400">Tasks</span>
            </Link>
            <nav aria-label="Main" className="flex items-center gap-2 text-sm">
              {user ? (
                <>
                  <Link
                    href="/projects"
                    className="rounded-lg px-3 py-2 font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Projects
                  </Link>
                  <span className="hidden text-zinc-600 sm:inline dark:text-zinc-400" data-testid="current-user">
                    {user.name}
                  </span>
                  <form action={signOutAction}>
                    <button type="submit" className="btn-secondary">
                      Sign out
                    </button>
                  </form>
                </>
              ) : (
                <>
                  <Link
                    href="/sign-in"
                    className="rounded-lg px-3 py-2 font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    Sign in
                  </Link>
                  <Link href="/sign-up" className="btn-primary">
                    Sign up
                  </Link>
                </>
              )}
              <ThemeToggle />
            </nav>
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">
          {children}
        </main>
        <footer className="border-t border-zinc-200 py-6 text-center text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
          Next.js 16 · PostgreSQL ·{" "}
          <a className="link" href="https://syncbay.app">
            Deploy on Syncbay
          </a>
        </footer>
      </body>
    </html>
  );
}
