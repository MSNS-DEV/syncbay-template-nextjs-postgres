// Seeds the demo account when SEED_DEMO_DATA=true and the database has no users.
// Safe to run on every start: it does nothing once any user exists.
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const log = (level, msg, fields = {}) =>
  process.stdout.write(JSON.stringify({ time: new Date().toISOString(), level, msg, ...fields }) + "\n");

if (process.env.SEED_DEMO_DATA !== "true") {
  log("info", "seed skipped", { reason: "SEED_DEMO_DATA is not true" });
  process.exit(0);
}

const prisma = new PrismaClient();
try {
  if ((await prisma.user.count()) > 0) {
    log("info", "seed skipped", { reason: "database already has users" });
  } else {
    const due = (days) => new Date(new Date().setUTCHours(0, 0, 0, 0) + days * 86_400_000);
    await prisma.user.create({
      data: {
        email: "demo@syncbay.app",
        name: "Demo User",
        passwordHash: await bcrypt.hash("demo-password", 12),
        projects: {
          create: {
            name: "Website relaunch",
            tasks: {
              create: [
                { title: "Pick the new logo", status: "DONE", description: "Two finalists from the design review." },
                { title: "Write launch announcement", status: "DOING", dueDate: due(3) },
                {
                  title: "Migrate pricing page",
                  status: "TODO",
                  dueDate: due(7),
                  description: "Keep the old URLs working with redirects.",
                },
                { title: "Set up status page", status: "TODO" },
              ],
            },
          },
        },
      },
    });
    log("info", "seeded demo data", { email: "demo@syncbay.app" });
  }
} finally {
  await prisma.$disconnect();
}
