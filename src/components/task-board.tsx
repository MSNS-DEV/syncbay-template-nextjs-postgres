"use client";

import { useOptimistic, useRef, useState, useTransition } from "react";
import { createTaskAction, deleteTaskAction, setTaskStatusAction, updateTaskAction } from "@/app/actions/tasks";
import type { TaskView } from "@/lib/board";
import { STATUS_LABEL, TASK_STATUSES, type TaskStatusSlug } from "@/lib/validation";

type OptimisticAction =
  | { type: "add"; task: TaskView }
  | { type: "status"; id: string; status: TaskStatusSlug }
  | { type: "update"; id: string; patch: Partial<TaskView> }
  | { type: "delete"; id: string };

function reduce(tasks: TaskView[], action: OptimisticAction): TaskView[] {
  switch (action.type) {
    case "add":
      return [...tasks, action.task];
    case "status":
      return tasks.map((t) => (t.id === action.id ? { ...t, status: action.status } : t));
    case "update":
      return tasks.map((t) => (t.id === action.id ? { ...t, ...action.patch } : t));
    case "delete":
      return tasks.filter((t) => t.id !== action.id);
  }
}

const STATUS_BADGE: Record<TaskStatusSlug, string> = {
  todo: "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200",
  doing: "bg-brand text-brand-contrast",
  done: "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200",
};

function formatDue(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function isOverdue(task: TaskView): boolean {
  if (!task.dueDate || task.status === "done") return false;
  return task.dueDate < new Date().toISOString().slice(0, 10);
}

interface Props {
  projectId: string;
  tasks: TaskView[];
  filter: TaskStatusSlug | null;
}

export function TaskBoard({ projectId, tasks, filter }: Props) {
  const [optimistic, apply] = useOptimistic(tasks, reduce);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const formRef = useRef<HTMLFormElement>(null);

  const visible = filter ? optimistic.filter((t) => t.status === filter) : optimistic;

  async function addTask(form: FormData) {
    const title = String(form.get("title") ?? "").trim();
    setError(null);
    setFieldErrors({});
    if (title) {
      apply({
        type: "add",
        task: {
          id: `pending-${Date.now()}`,
          title,
          description: String(form.get("description") ?? "").trim() || null,
          status: (String(form.get("status") ?? "todo") as TaskStatusSlug) || "todo",
          dueDate: String(form.get("dueDate") ?? "") || null,
        },
      });
    }
    const result = await createTaskAction(form);
    if (result.ok) {
      formRef.current?.reset();
    } else {
      setError(result.error);
      setFieldErrors(result.fieldErrors ?? {});
    }
  }

  function changeStatus(id: string, status: TaskStatusSlug) {
    setError(null);
    startTransition(async () => {
      apply({ type: "status", id, status });
      const result = await setTaskStatusAction(id, status);
      if (!result.ok) setError(result.error);
    });
  }

  function remove(id: string) {
    setError(null);
    startTransition(async () => {
      apply({ type: "delete", id });
      const result = await deleteTaskAction(id);
      if (!result.ok) setError(result.error);
    });
  }

  function update(id: string, form: FormData, done: () => void) {
    setError(null);
    startTransition(async () => {
      apply({
        type: "update",
        id,
        patch: {
          title: String(form.get("title") ?? "").trim(),
          description: String(form.get("description") ?? "").trim() || null,
          dueDate: String(form.get("dueDate") ?? "") || null,
        },
      });
      const result = await updateTaskAction(form);
      if (result.ok) done();
      else setError(result.error);
    });
  }

  return (
    <div className="space-y-6">
      <section aria-labelledby="add-task" className="card p-4">
        <h2 id="add-task" className="mb-3 font-semibold">
          Add a task
        </h2>
        <form ref={formRef} action={addTask} className="grid gap-3 sm:grid-cols-6" noValidate>
          <input type="hidden" name="projectId" value={projectId} />
          <div className="sm:col-span-3">
            <label htmlFor="task-title" className="label">
              Title
            </label>
            <input
              id="task-title"
              name="title"
              required
              maxLength={200}
              className="input"
              aria-invalid={fieldErrors.title ? true : undefined}
              aria-describedby={fieldErrors.title ? "task-title-error" : undefined}
            />
            {fieldErrors.title ? (
              <p id="task-title-error" className="field-error">
                {fieldErrors.title}
              </p>
            ) : null}
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="task-due" className="label">
              Due date <span className="font-normal text-zinc-600 dark:text-zinc-400">(optional)</span>
            </label>
            <input
              id="task-due"
              name="dueDate"
              type="date"
              className="input"
              aria-invalid={fieldErrors.dueDate ? true : undefined}
            />
            {fieldErrors.dueDate ? <p className="field-error">{fieldErrors.dueDate}</p> : null}
          </div>
          <div className="sm:col-span-1">
            <label htmlFor="task-status" className="label">
              Status
            </label>
            <select id="task-status" name="status" className="input" defaultValue={filter ?? "todo"}>
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="task-description" className="label">
              Description <span className="font-normal text-zinc-600 dark:text-zinc-400">(optional)</span>
            </label>
            <textarea id="task-description" name="description" rows={2} maxLength={2000} className="input" />
            {fieldErrors.description ? <p className="field-error">{fieldErrors.description}</p> : null}
          </div>
          <div className="flex items-end sm:col-span-1">
            <button type="submit" className="btn-primary w-full">
              Add task
            </button>
          </div>
        </form>
      </section>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
        >
          {error}
        </p>
      ) : null}

      {visible.length === 0 ? (
        <p className="card p-6 text-center text-zinc-700 dark:text-zinc-300" data-testid="empty-tasks">
          {filter ? `No tasks in “${STATUS_LABEL[filter]}”.` : "No tasks yet. Add the first one above."}
        </p>
      ) : (
        <ul className="space-y-3" aria-label="Tasks" data-testid="task-list">
          {visible.map((task) => (
            <TaskItem
              key={task.id}
              task={task}
              onStatus={(s) => changeStatus(task.id, s)}
              onDelete={() => remove(task.id)}
              onUpdate={(form, done) => update(task.id, form, done)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function TaskItem({
  task,
  onStatus,
  onDelete,
  onUpdate,
}: {
  task: TaskView;
  onStatus: (status: TaskStatusSlug) => void;
  onDelete: () => void;
  onUpdate: (form: FormData, done: () => void) => void;
}) {
  const [editing, setEditing] = useState(false);
  const pending = task.id.startsWith("pending-");
  const titleId = `task-${task.id}-title`;

  if (editing) {
    return (
      <li className="card p-4">
        <form
          action={(form) => onUpdate(form, () => setEditing(false))}
          className="grid gap-3 sm:grid-cols-6"
          aria-label={`Edit ${task.title}`}
        >
          <input type="hidden" name="taskId" value={task.id} />
          <div className="sm:col-span-4">
            <label htmlFor={`${titleId}-edit`} className="label">
              Title
            </label>
            <input
              id={`${titleId}-edit`}
              name="title"
              defaultValue={task.title}
              required
              maxLength={200}
              className="input"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor={`${titleId}-due`} className="label">
              Due date
            </label>
            <input
              id={`${titleId}-due`}
              name="dueDate"
              type="date"
              defaultValue={task.dueDate ?? ""}
              className="input"
            />
          </div>
          <div className="sm:col-span-6">
            <label htmlFor={`${titleId}-desc`} className="label">
              Description
            </label>
            <textarea
              id={`${titleId}-desc`}
              name="description"
              rows={3}
              maxLength={2000}
              defaultValue={task.description ?? ""}
              className="input"
            />
          </div>
          <div className="flex gap-2 sm:col-span-6">
            <button type="submit" className="btn-primary">
              Save
            </button>
            <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li
      className="card p-4"
      aria-labelledby={titleId}
      data-testid="task"
      data-status={task.status}
      aria-busy={pending || undefined}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              id={titleId}
              className={`font-semibold break-words ${task.status === "done" ? "text-zinc-500 line-through dark:text-zinc-400" : ""}`}
            >
              {task.title}
            </h3>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE[task.status]}`}
              data-testid="task-status"
            >
              {STATUS_LABEL[task.status]}
            </span>
            {task.dueDate ? (
              <span
                className={`text-xs ${isOverdue(task) ? "font-semibold text-red-700 dark:text-red-400" : "text-zinc-600 dark:text-zinc-400"}`}
              >
                {isOverdue(task) ? "Overdue · " : "Due "}
                <time dateTime={task.dueDate}>{formatDue(task.dueDate)}</time>
              </span>
            ) : null}
          </div>
          {task.description ? (
            <p className="text-sm whitespace-pre-line break-words text-zinc-700 dark:text-zinc-300">
              {task.description}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={`Actions for ${task.title}`}>
          {TASK_STATUSES.filter((s) => s !== task.status).map((s) => (
            <button key={s} type="button" className="btn-secondary" disabled={pending} onClick={() => onStatus(s)}>
              Move to {STATUS_LABEL[s].toLowerCase()}
            </button>
          ))}
          <button type="button" className="btn-secondary" disabled={pending} onClick={() => setEditing(true)}>
            Edit
          </button>
          <button
            type="button"
            className="btn-secondary text-red-700 dark:text-red-400"
            disabled={pending}
            onClick={onDelete}
            aria-label={`Delete ${task.title}`}
          >
            Delete
          </button>
        </div>
      </div>
    </li>
  );
}
