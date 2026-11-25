import Link from "next/link";
import { redirect } from "next/navigation";
import { readBrand } from "@/lib/brand";
import { getCurrentUser } from "@/lib/session";

const FEATURES = [
  { title: "Projects", body: "Group work into projects. Rename or delete them at any time." },
  { title: "Tasks that move", body: "To do, doing, done: change status in one click, with optimistic updates." },
  { title: "Filters", body: "Focus on what is open, in progress or finished." },
  { title: "Private by default", body: "Every query is scoped to your account. Nobody else sees your board." },
];

export default async function HomePage() {
  if (await getCurrentUser()) redirect("/projects");
  const brand = readBrand();
  const demo = process.env.SEED_DEMO_DATA === "true";

  return (
    <div className="space-y-12">
      <section className="grid items-center gap-8 py-6 md:grid-cols-2">
        <div className="space-y-5">
          <p className="inline-flex items-center gap-2 rounded-full border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:text-zinc-300">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand" />
            {brand.name} task board
          </p>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Plan the work. Ship the work.</h1>
          <p className="max-w-prose text-lg text-zinc-700 dark:text-zinc-300">
            A small, fast task board for your team&apos;s projects. Built with Next.js 16 Server Components and Server
            Actions on PostgreSQL.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/sign-up" className="btn-primary">
              Create a free account
            </Link>
            <Link href="/sign-in" className="btn-secondary">
              Sign in
            </Link>
          </div>
          {demo ? (
            <p className="text-sm text-zinc-600 dark:text-zinc-400" data-testid="demo-hint">
              Demo account: <code className="font-mono">demo@syncbay.app</code> /{" "}
              <code className="font-mono">demo-password</code>
            </p>
          ) : null}
        </div>
        <div aria-hidden="true" className="card p-5">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-semibold">Website relaunch</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">3 open · 1 done</p>
          </div>
          <ul className="space-y-2 text-sm">
            {[
              ["Write launch announcement", "Doing"],
              ["Migrate pricing page", "To do"],
              ["Set up status page", "To do"],
              ["Pick the new logo", "Done"],
            ].map(([title, status]) => (
              <li
                key={title}
                className="flex items-center justify-between rounded-lg border border-zinc-200 px-3 py-2 dark:border-zinc-800"
              >
                <span className={status === "Done" ? "text-zinc-500 line-through dark:text-zinc-400" : ""}>
                  {title}
                </span>
                <span
                  className={
                    status === "Doing"
                      ? "rounded-full bg-brand px-2 py-0.5 text-xs font-semibold text-brand-contrast"
                      : "rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  }
                >
                  {status}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section aria-labelledby="features-title">
        <h2 id="features-title" className="sr-only">
          Features
        </h2>
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f) => (
            <li key={f.title} className="card p-5">
              <h3 className="font-semibold">{f.title}</h3>
              <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">{f.body}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
