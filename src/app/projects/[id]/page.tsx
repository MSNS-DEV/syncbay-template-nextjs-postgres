import type { Metadata } from "next";
import Link from "next/link";
import { DeleteProjectButton, RenameProjectForm } from "@/components/project-forms";
import { TaskBoard } from "@/components/task-board";
import { countTasks, getProject, listTasks } from "@/lib/board";
import { getDb } from "@/lib/db";
import { orNotFound, requireUser } from "@/lib/session";
import { idSchema, parseStatusFilter, STATUS_LABEL, TASK_STATUSES } from "@/lib/validation";

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

async function loadProject(id: string) {
  const user = await requireUser();
  const parsedId = idSchema.safeParse(id);
  const project = parsedId.success ? await getProject(getDb(), user.id, parsedId.data) : null;
  return { user, project: orNotFound(project) };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { project } = await loadProject((await params).id);
  return { title: project.name };
}

export default async function ProjectPage({ params, searchParams }: Props) {
  const { user, project } = await loadProject((await params).id);
  const filter = parseStatusFilter((await searchParams).status);
  const db = getDb();
  const [tasks, counts] = await Promise.all([
    listTasks(db, user.id, project.id, filter),
    countTasks(db, user.id, project.id),
  ]);
  const total = counts.todo + counts.doing + counts.done;
  const tabs = [
    { key: null, label: "All", count: total },
    ...TASK_STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s], count: counts[s] })),
  ];

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link href="/projects" className="link">
          ← All projects
        </Link>
      </nav>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <RenameProjectForm key={project.name} projectId={project.id} name={project.name} />
        <DeleteProjectButton projectId={project.id} name={project.name} />
      </div>
      <nav aria-label="Filter tasks by status">
        <ul className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <li key={tab.label}>
                <Link
                  href={tab.key ? `/projects/${project.id}?status=${tab.key}` : `/projects/${project.id}`}
                  aria-current={active ? "page" : undefined}
                  className={
                    active
                      ? "inline-flex min-h-10 items-center gap-2 rounded-full bg-zinc-900 px-4 text-sm font-semibold text-white dark:bg-zinc-100 dark:text-zinc-900"
                      : "inline-flex min-h-10 items-center gap-2 rounded-full border border-zinc-300 px-4 text-sm font-medium hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800"
                  }
                >
                  {tab.label}
                  <span className="tabular-nums opacity-80" data-testid={`count-${tab.key ?? "all"}`}>
                    {tab.count}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <TaskBoard key={filter ?? "all"} projectId={project.id} tasks={tasks} filter={filter} />
    </div>
  );
}
