"use server";

import { revalidatePath } from "next/cache";
import * as board from "@/lib/board";
import { getDb } from "@/lib/db";
import { requireWriter, WriteRateLimitError } from "@/lib/session";
import {
  createTaskSchema,
  deleteTaskSchema,
  fieldErrors,
  formToObject,
  setTaskStatusSchema,
  updateTaskSchema,
} from "@/lib/validation";

export type TaskResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

async function guarded<T>(fn: () => Promise<TaskResult<T>>): Promise<TaskResult<T>> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof WriteRateLimitError) return { ok: false, error: error.message };
    throw error;
  }
}

const NOT_FOUND = { ok: false as const, error: "Task not found." };

export async function createTaskAction(form: FormData): Promise<TaskResult<board.TaskView>> {
  return guarded(async () => {
    const userId = await requireWriter();
    const parsed = createTaskSchema.safeParse(formToObject(form));
    if (!parsed.success) {
      return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
    }
    const { projectId, ...input } = parsed.data;
    const task = await board.createTask(getDb(), userId, projectId, input);
    if (!task) return { ok: false, error: "Project not found." };
    revalidatePath(`/projects/${projectId}`);
    return { ok: true, data: task };
  });
}

export async function updateTaskAction(form: FormData): Promise<TaskResult> {
  return guarded(async () => {
    const userId = await requireWriter();
    const parsed = updateTaskSchema.safeParse(formToObject(form));
    if (!parsed.success) {
      return { ok: false, error: "Check the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
    }
    const { taskId, ...input } = parsed.data;
    const db = getDb();
    const projectId = await board.taskProjectId(db, userId, taskId);
    if (!projectId || !(await board.updateTask(db, userId, taskId, input))) return NOT_FOUND;
    revalidatePath(`/projects/${projectId}`);
    return { ok: true, data: undefined };
  });
}

export async function setTaskStatusAction(taskId: string, status: string): Promise<TaskResult> {
  return guarded(async () => {
    const userId = await requireWriter();
    const parsed = setTaskStatusSchema.safeParse({ taskId, status });
    if (!parsed.success) return { ok: false, error: "Invalid status change." };
    const db = getDb();
    const projectId = await board.taskProjectId(db, userId, parsed.data.taskId);
    if (!projectId || !(await board.setTaskStatus(db, userId, parsed.data.taskId, parsed.data.status))) {
      return NOT_FOUND;
    }
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/projects");
    return { ok: true, data: undefined };
  });
}

export async function deleteTaskAction(taskId: string): Promise<TaskResult> {
  return guarded(async () => {
    const userId = await requireWriter();
    const parsed = deleteTaskSchema.safeParse({ taskId });
    if (!parsed.success) return NOT_FOUND;
    const db = getDb();
    const projectId = await board.taskProjectId(db, userId, parsed.data.taskId);
    if (!projectId || !(await board.deleteTask(db, userId, parsed.data.taskId))) return NOT_FOUND;
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/projects");
    return { ok: true, data: undefined };
  });
}
