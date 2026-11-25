"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import {
  createProjectAction,
  deleteProjectAction,
  renameProjectAction,
  type ProjectFormState,
} from "@/app/actions/projects";

export function CreateProjectForm() {
  const [state, action, pending] = useActionState(createProjectAction, {} as ProjectFormState);
  const error = state.fieldErrors?.name ?? state.error;
  return (
    <form action={action} className="flex flex-col gap-2 sm:flex-row sm:items-start" noValidate>
      <div className="flex-1">
        <label htmlFor="project-name" className="sr-only">
          Project name
        </label>
        <input
          id="project-name"
          name="name"
          placeholder="New project name"
          maxLength={80}
          required
          className="input"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "project-name-error" : undefined}
        />
        {error ? (
          <p id="project-name-error" className="field-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <button type="submit" className="btn-primary" disabled={pending}>
        {pending ? "Creating…" : "Create project"}
      </button>
    </form>
  );
}

export function RenameProjectForm({ projectId, name }: { projectId: string; name: string }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useActionState(renameProjectAction, {} as ProjectFormState);
  const inputRef = useRef<HTMLInputElement>(null);
  const [lastState, setLastState] = useState(state);

  // Close the editor once a rename succeeded.
  if (state !== lastState) {
    setLastState(state);
    if (state.ok) setEditing(false);
  }

  useEffect(() => {
    if (editing) inputRef.current?.focus();
  }, [editing]);

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold break-words sm:text-3xl" data-testid="project-title">
          {name}
        </h1>
        <button type="button" className="btn-secondary" onClick={() => setEditing(true)}>
          Rename
        </button>
      </div>
    );
  }
  const error = state.fieldErrors?.name ?? state.error;
  return (
    <form action={action} className="flex flex-col gap-2 sm:flex-row sm:items-start" noValidate>
      <input type="hidden" name="projectId" value={projectId} />
      <div className="flex-1">
        <label htmlFor="rename-project" className="label">
          Project name
        </label>
        <input
          ref={inputRef}
          id="rename-project"
          name="name"
          defaultValue={name}
          maxLength={80}
          required
          className="input"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "rename-project-error" : undefined}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(false);
          }}
        />
        {error ? (
          <p id="rename-project-error" className="field-error" role="alert">
            {error}
          </p>
        ) : null}
      </div>
      <div className="flex gap-2 sm:pt-6">
        <button type="submit" className="btn-primary" disabled={pending}>
          Save
        </button>
        <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

export function DeleteProjectButton({ projectId, name }: { projectId: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const [state, action, pending] = useActionState(deleteProjectAction, {} as ProjectFormState);
  if (!confirming) {
    return (
      <button type="button" className="btn-secondary" onClick={() => setConfirming(true)}>
        Delete project
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-2" role="group" aria-label="Confirm delete">
      <input type="hidden" name="projectId" value={projectId} />
      <p className="text-sm text-zinc-700 dark:text-zinc-300">Delete “{name}” and all of its tasks?</p>
      <button type="submit" className="btn-danger" disabled={pending}>
        {pending ? "Deleting…" : "Yes, delete"}
      </button>
      <button type="button" className="btn-secondary" onClick={() => setConfirming(false)}>
        Cancel
      </button>
      {state.error ? (
        <p className="field-error w-full" role="alert">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
