import type { Metadata } from "next";
import Link from "next/link";
import { CreateProjectForm } from "@/components/project-forms";
import { listProjects } from "@/lib/board";
import { getDb } from "@/lib/db";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = { title: "Projects" };

export default async function ProjectsPage() {
  const user = await requireUser();
  const projects = await listProjects(getDb(), user.id);

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-3xl font-bold">Projects</h1>
        <p className="text-zinc-700 dark:text-zinc-300">
          {projects.length === 0
            ? "Create your first project to start tracking tasks."
            : `${projects.length} project${projects.length === 1 ? "" : "s"}`}
        </p>
      </div>
      <section aria-labelledby="new-project" className="card p-4">
        <h2 id="new-project" className="mb-3 font-semibold">
          New project
        </h2>
        <CreateProjectForm />
      </section>
      {projects.length > 0 ? (
        <ul className="grid gap-4 sm:grid-cols-2" aria-label="Your projects">
          {projects.map((p) => {
            const total = p.counts.todo + p.counts.doing + p.counts.done;
            const pct = total ? Math.round((p.counts.done / total) * 100) : 0;
            return (
              <li key={p.id}>
                <Link
                  href={`/projects/${p.id}`}
                  className="card block p-5 transition hover:border-zinc-400 dark:hover:border-zinc-600"
                >
                  <h3 className="truncate text-lg font-semibold">{p.name}</h3>
                  <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                    {p.counts.todo} to do · {p.counts.doing} doing · {p.counts.done} done
                  </p>
                  <div
                    className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
                    role="progressbar"
                    aria-label={`${p.name} progress`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                  >
                    <svg className="block h-2 w-full" preserveAspectRatio="none" viewBox="0 0 100 1" aria-hidden="true">
                      <rect width={pct} height="1" fill="var(--brand-primary)" />
                    </svg>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
