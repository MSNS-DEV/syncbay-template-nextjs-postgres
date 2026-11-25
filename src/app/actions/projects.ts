"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import * as board from "@/lib/board";
import { getDb } from "@/lib/db";
import { requireWriter, WriteRateLimitError } from "@/lib/session";
import { createProjectSchema, fieldErrors, formToObject, idSchema, renameProjectSchema } from "@/lib/validation";

export interface ProjectFormState {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
}

async function guarded(fn: () => Promise<ProjectFormState>): Promise<ProjectFormState> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof WriteRateLimitError) return { error: error.message };
    throw error;
  }
}

export async function createProjectAction(_prev: ProjectFormState, form: FormData): Promise<ProjectFormState> {
  return guarded(async () => {
    const userId = await requireWriter();
    const parsed = createProjectSchema.safeParse(formToObject(form));
    if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
    const project = await board.createProject(getDb(), userId, parsed.data.name);
    revalidatePath("/projects");
    redirect(`/projects/${project.id}`);
  });
}

export async function renameProjectAction(_prev: ProjectFormState, form: FormData): Promise<ProjectFormState> {
  return guarded(async () => {
    const userId = await requireWriter();
    const parsed = renameProjectSchema.safeParse(formToObject(form));
    if (!parsed.success) return { fieldErrors: fieldErrors(parsed.error) };
    const ok = await board.renameProject(getDb(), userId, parsed.data.projectId, parsed.data.name);
    if (!ok) return { error: "Project not found." };
    revalidatePath(`/projects/${parsed.data.projectId}`);
    revalidatePath("/projects");
    return { ok: true };
  });
}

export async function deleteProjectAction(_prev: ProjectFormState, form: FormData): Promise<ProjectFormState> {
  return guarded(async () => {
    const userId = await requireWriter();
    const parsed = idSchema.safeParse(form.get("projectId"));
    if (!parsed.success) return { error: "Project not found." };
    const ok = await board.deleteProject(getDb(), userId, parsed.data);
    if (!ok) return { error: "Project not found." };
    revalidatePath("/projects");
    redirect("/projects");
  });
}
