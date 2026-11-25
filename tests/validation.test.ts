import { describe, expect, it } from "vitest";
import {
  createTaskSchema,
  fieldErrors,
  formToObject,
  idSchema,
  parseStatusFilter,
  renameProjectSchema,
  setTaskStatusSchema,
  signInSchema,
  signUpSchema,
  updateTaskSchema,
} from "@/lib/validation";

const ID = "clx0abcdefghijklmnopqrstu";

describe("signUpSchema", () => {
  it("normalises email and trims the name", () => {
    const parsed = signUpSchema.parse({ name: "  Ada ", email: " Ada@Example.COM ", password: "longenough" });
    expect(parsed).toEqual({ name: "Ada", email: "ada@example.com", password: "longenough" });
  });

  it("rejects a bad email, a short password and an empty name", () => {
    const result = signUpSchema.safeParse({ name: " ", email: "nope", password: "short" });
    expect(result.success).toBe(false);
    expect(fieldErrors(result.error!)).toEqual({
      name: "Enter your name.",
      email: "Enter a valid email address.",
      password: "Password must be at least 8 characters.",
    });
  });

  it("rejects passwords longer than bcrypt's 72 bytes", () => {
    expect(signUpSchema.safeParse({ name: "A", email: "a@b.co", password: "x".repeat(73) }).success).toBe(false);
  });
});

describe("signInSchema", () => {
  it("requires a password", () => {
    const result = signInSchema.safeParse({ email: "a@b.co", password: "" });
    expect(result.success).toBe(false);
  });
});

describe("ids", () => {
  it("accepts cuids and rejects anything else", () => {
    expect(idSchema.safeParse(ID).success).toBe(true);
    for (const bad of ["", "abc", "../etc/passwd", "CLX0ABCDEFGHIJKLMNOPQRSTU", `${ID}' OR 1=1`]) {
      expect(idSchema.safeParse(bad).success).toBe(false);
    }
  });
});

describe("project names", () => {
  it("trims and bounds the name", () => {
    expect(renameProjectSchema.parse({ projectId: ID, name: "  Roadmap  " }).name).toBe("Roadmap");
    expect(renameProjectSchema.safeParse({ projectId: ID, name: "   " }).success).toBe(false);
    expect(renameProjectSchema.safeParse({ projectId: ID, name: "x".repeat(81) }).success).toBe(false);
  });
});

describe("createTaskSchema", () => {
  it("defaults status to todo and empty optionals to null", () => {
    expect(createTaskSchema.parse({ projectId: ID, title: " Ship it ", description: "  ", dueDate: "" })).toEqual({
      projectId: ID,
      title: "Ship it",
      description: null,
      dueDate: null,
      status: "todo",
    });
  });

  it("parses a due date as a UTC date", () => {
    const parsed = createTaskSchema.parse({ projectId: ID, title: "T", dueDate: "2030-01-15" });
    expect(parsed.dueDate?.toISOString()).toBe("2030-01-15T00:00:00.000Z");
  });

  it("rejects impossible or malformed dates", () => {
    for (const dueDate of ["2030-02-30", "15/01/2030", "2030-1-5", "tomorrow"]) {
      expect(createTaskSchema.safeParse({ projectId: ID, title: "T", dueDate }).success).toBe(false);
    }
  });

  it("rejects unknown statuses and over-long text", () => {
    expect(createTaskSchema.safeParse({ projectId: ID, title: "T", status: "blocked" }).success).toBe(false);
    expect(createTaskSchema.safeParse({ projectId: ID, title: "x".repeat(201) }).success).toBe(false);
    expect(createTaskSchema.safeParse({ projectId: ID, title: "T", description: "x".repeat(2001) }).success).toBe(
      false,
    );
  });
});

describe("task updates", () => {
  it("validates status changes", () => {
    expect(setTaskStatusSchema.safeParse({ taskId: ID, status: "done" }).success).toBe(true);
    expect(setTaskStatusSchema.safeParse({ taskId: ID, status: "DONE" }).success).toBe(false);
  });

  it("requires a title when editing", () => {
    expect(updateTaskSchema.safeParse({ taskId: ID, title: "" }).success).toBe(false);
  });
});

describe("parseStatusFilter", () => {
  it("maps known values and ignores the rest", () => {
    expect(parseStatusFilter("doing")).toBe("doing");
    expect(parseStatusFilter(["done", "todo"])).toBe("done");
    expect(parseStatusFilter("everything")).toBeNull();
    expect(parseStatusFilter(undefined)).toBeNull();
  });
});

describe("formToObject", () => {
  it("keeps string fields and drops Next.js action fields", () => {
    const form = new FormData();
    form.set("title", "A");
    form.set("$ACTION_ID_abc", "");
    form.set("file", new Blob(["x"]));
    expect(formToObject(form)).toEqual({ title: "A" });
  });
});
