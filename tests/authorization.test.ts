import type { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import * as board from "@/lib/board";
import { projectScope, projectTasksScope, taskScope } from "@/lib/scopes";

const ALICE = "alice000000000000000000001";
const BOB = "bob00000000000000000000002";
const PROJECT = "proj00000000000000000000001";
const TASK = "task00000000000000000000001";

/** A Prisma stand-in that records calls; each method returns what the test configures. */
function fakeDb(results: Partial<Record<string, unknown>> = {}) {
  const calls: { model: string; method: string; args: unknown }[] = [];
  const model = (name: string) =>
    new Proxy(
      {},
      {
        get: (_t, method: string) =>
          vi.fn(async (args: unknown) => {
            calls.push({ model: name, method, args });
            return results[`${name}.${method}`];
          }),
      },
    );
  const db = { project: model("project"), task: model("task") } as unknown as PrismaClient;
  return { db, calls };
}

describe("ownership scopes", () => {
  it("put the owner into every where clause", () => {
    expect(projectScope(ALICE, PROJECT)).toEqual({ id: PROJECT, ownerId: ALICE });
    expect(taskScope(ALICE, TASK)).toEqual({ id: TASK, project: { ownerId: ALICE } });
    expect(projectTasksScope(ALICE, PROJECT)).toEqual({ projectId: PROJECT, project: { ownerId: ALICE } });
  });

  it("refuse to build a scope without a user", () => {
    expect(() => projectScope("", PROJECT)).toThrow();
    expect(() => taskScope("", TASK)).toThrow();
    expect(() => projectTasksScope("", PROJECT)).toThrow();
  });
});

describe("board data access", () => {
  it("looks projects up by id AND owner", async () => {
    const { db, calls } = fakeDb({ "project.findFirst": null });
    expect(await board.getProject(db, BOB, PROJECT)).toBeNull();
    expect(calls[0]).toMatchObject({
      model: "project",
      method: "findFirst",
      args: { where: { id: PROJECT, ownerId: BOB } },
    });
  });

  it("lists only the user's projects", async () => {
    const { db, calls } = fakeDb({ "project.findMany": [], "task.groupBy": [] });
    await board.listProjects(db, ALICE);
    expect(calls[0]!.args).toMatchObject({ where: { ownerId: ALICE } });
    expect(calls[1]!.args).toMatchObject({ where: { project: { ownerId: ALICE } } });
  });

  it("does not create a task in someone else's project", async () => {
    const { db, calls } = fakeDb({ "project.findFirst": null });
    const task = await board.createTask(db, BOB, PROJECT, {
      title: "x",
      description: null,
      dueDate: null,
      status: "todo",
    });
    expect(task).toBeNull();
    expect(calls.map((c) => `${c.model}.${c.method}`)).toEqual(["project.findFirst"]);
  });

  it("creates a task in an owned project", async () => {
    const { db, calls } = fakeDb({
      "project.findFirst": { id: PROJECT, name: "P" },
      "task.create": { id: TASK, title: "x", description: null, status: "TODO", dueDate: new Date("2030-01-15") },
    });
    const task = await board.createTask(db, ALICE, PROJECT, {
      title: "x",
      description: null,
      dueDate: null,
      status: "todo",
    });
    expect(task).toEqual({ id: TASK, title: "x", description: null, status: "todo", dueDate: "2030-01-15" });
    expect(calls[1]!.args).toMatchObject({ data: { projectId: PROJECT, status: "TODO" } });
  });

  it("reports false when a rename, delete or task change matches nothing", async () => {
    const { db, calls } = fakeDb({
      "project.updateMany": { count: 0 },
      "project.deleteMany": { count: 0 },
      "task.updateMany": { count: 0 },
      "task.deleteMany": { count: 0 },
    });
    expect(await board.renameProject(db, BOB, PROJECT, "Mine now")).toBe(false);
    expect(await board.deleteProject(db, BOB, PROJECT)).toBe(false);
    expect(await board.setTaskStatus(db, BOB, TASK, "done")).toBe(false);
    expect(await board.updateTask(db, BOB, TASK, { title: "t", description: null, dueDate: null })).toBe(false);
    expect(await board.deleteTask(db, BOB, TASK)).toBe(false);
    for (const call of calls) {
      const where = (call.args as { where: Record<string, unknown> }).where;
      expect(JSON.stringify(where)).toContain(BOB);
    }
  });

  it("scopes task updates through the owning project", async () => {
    const { db, calls } = fakeDb({ "task.updateMany": { count: 1 } });
    expect(await board.setTaskStatus(db, ALICE, TASK, "doing")).toBe(true);
    expect(calls[0]!.args).toEqual({ where: { id: TASK, project: { ownerId: ALICE } }, data: { status: "DOING" } });
  });

  it("filters the task list by status inside the owner scope", async () => {
    const { db, calls } = fakeDb({ "task.findMany": [] });
    await board.listTasks(db, ALICE, PROJECT, "done");
    expect(calls[0]!.args).toMatchObject({
      where: { projectId: PROJECT, project: { ownerId: ALICE }, status: "DONE" },
    });
  });

  it("counts tasks per status", async () => {
    const { db } = fakeDb({
      "task.groupBy": [
        { status: "TODO", _count: { _all: 2 } },
        { status: "DONE", _count: { _all: 5 } },
      ],
    });
    expect(await board.countTasks(db, ALICE, PROJECT)).toEqual({ todo: 2, doing: 0, done: 5 });
  });
});
