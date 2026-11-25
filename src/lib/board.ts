import type { PrismaClient, TaskStatus } from "@prisma/client";
import { projectScope, projectTasksScope, taskScope } from "./scopes";
import { STATUS_FROM_DB, STATUS_TO_DB, type TaskStatusSlug } from "./validation";

/**
 * Data access for projects and tasks. Every function takes the signed-in
 * user's id and scopes its query by owner; a foreign id behaves like a
 * missing one (null / false), which the UI turns into a 404.
 */
type Db = Pick<PrismaClient, "project" | "task">;

export interface TaskView {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatusSlug;
  /** `YYYY-MM-DD` or null. */
  dueDate: string | null;
}

export interface StatusCounts {
  todo: number;
  doing: number;
  done: number;
}

export function toTaskView(task: {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  dueDate: Date | null;
}): TaskView {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: STATUS_FROM_DB[task.status],
    dueDate: task.dueDate ? task.dueDate.toISOString().slice(0, 10) : null,
  };
}

export function emptyCounts(): StatusCounts {
  return { todo: 0, doing: 0, done: 0 };
}

export async function listProjects(db: Db, userId: string) {
  const projects = await db.project.findMany({
    where: { ownerId: userId },
    orderBy: { createdAt: "desc" },
    select: { id: true, name: true, updatedAt: true },
  });
  const grouped = await db.task.groupBy({
    by: ["projectId", "status"],
    where: { project: { ownerId: userId } },
    _count: { _all: true },
  });
  const counts = new Map<string, StatusCounts>();
  for (const row of grouped) {
    const entry = counts.get(row.projectId) ?? emptyCounts();
    entry[STATUS_FROM_DB[row.status]] = row._count._all;
    counts.set(row.projectId, entry);
  }
  return projects.map((p) => ({ ...p, counts: counts.get(p.id) ?? emptyCounts() }));
}

export function getProject(db: Db, userId: string, projectId: string) {
  return db.project.findFirst({
    where: projectScope(userId, projectId),
    select: { id: true, name: true },
  });
}

export function createProject(db: Db, userId: string, name: string) {
  return db.project.create({ data: { name, ownerId: userId }, select: { id: true, name: true } });
}

export async function renameProject(db: Db, userId: string, projectId: string, name: string) {
  const { count } = await db.project.updateMany({ where: projectScope(userId, projectId), data: { name } });
  return count === 1;
}

export async function deleteProject(db: Db, userId: string, projectId: string) {
  const { count } = await db.project.deleteMany({ where: projectScope(userId, projectId) });
  return count === 1;
}

export async function listTasks(db: Db, userId: string, projectId: string, status: TaskStatusSlug | null) {
  const where = {
    ...projectTasksScope(userId, projectId),
    ...(status ? { status: STATUS_TO_DB[status] } : {}),
  };
  const tasks = await db.task.findMany({
    where,
    orderBy: [{ createdAt: "asc" }],
    select: { id: true, title: true, description: true, status: true, dueDate: true },
  });
  return tasks.map(toTaskView);
}

export async function countTasks(db: Db, userId: string, projectId: string): Promise<StatusCounts> {
  const grouped = await db.task.groupBy({
    by: ["status"],
    where: projectTasksScope(userId, projectId),
    _count: { _all: true },
  });
  const counts = emptyCounts();
  for (const row of grouped) counts[STATUS_FROM_DB[row.status]] = row._count._all;
  return counts;
}

export interface TaskInput {
  title: string;
  description: string | null;
  dueDate: Date | null;
}

/** Creates a task in a project the user owns; null when the project is not theirs. */
export async function createTask(
  db: Db,
  userId: string,
  projectId: string,
  input: TaskInput & { status: TaskStatusSlug },
) {
  const project = await getProject(db, userId, projectId);
  if (!project) return null;
  const task = await db.task.create({
    data: {
      projectId: project.id,
      title: input.title,
      description: input.description,
      dueDate: input.dueDate,
      status: STATUS_TO_DB[input.status],
    },
    select: { id: true, title: true, description: true, status: true, dueDate: true },
  });
  return toTaskView(task);
}

/** The project id of a task the user owns, or null. */
export async function taskProjectId(db: Db, userId: string, taskId: string) {
  const task = await db.task.findFirst({ where: taskScope(userId, taskId), select: { projectId: true } });
  return task?.projectId ?? null;
}

export async function updateTask(db: Db, userId: string, taskId: string, input: TaskInput) {
  const { count } = await db.task.updateMany({ where: taskScope(userId, taskId), data: input });
  return count === 1;
}

export async function setTaskStatus(db: Db, userId: string, taskId: string, status: TaskStatusSlug) {
  const { count } = await db.task.updateMany({
    where: taskScope(userId, taskId),
    data: { status: STATUS_TO_DB[status] },
  });
  return count === 1;
}

export async function deleteTask(db: Db, userId: string, taskId: string) {
  const { count } = await db.task.deleteMany({ where: taskScope(userId, taskId) });
  return count === 1;
}
