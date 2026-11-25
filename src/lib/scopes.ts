/**
 * Ownership scopes. Every query on user data goes through one of these, so the
 * owner check is part of the SQL `WHERE` and cannot be forgotten or raced.
 */
export function projectScope(userId: string, projectId: string) {
  if (!userId) throw new Error("projectScope: userId is required");
  return { id: projectId, ownerId: userId };
}

export function taskScope(userId: string, taskId: string) {
  if (!userId) throw new Error("taskScope: userId is required");
  return { id: taskId, project: { ownerId: userId } };
}

export function projectTasksScope(userId: string, projectId: string) {
  if (!userId) throw new Error("projectTasksScope: userId is required");
  return { projectId, project: { ownerId: userId } };
}
