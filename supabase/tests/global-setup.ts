import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import EmbeddedPostgres from "embedded-postgres";
import { Client } from "pg";
import type { TestProject } from "vitest/node";

declare module "vitest" {
  interface ProvidedContext {
    databasePort: number;
  }
}

const root = join(import.meta.dirname, "..");

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close(() => {
        if (address && typeof address === "object") resolve(address.port);
        else reject(new Error("No free port"));
      });
    });
  });
}

// Starts a throwaway Postgres and applies every migration to an empty database,
// which each test file then copies.
export default async function setup(project: TestProject) {
  const directory = await mkdtemp(join(tmpdir(), "kenta-db-"));
  const port = await freePort();
  const server = new EmbeddedPostgres({
    databaseDir: join(directory, "data"),
    port,
    user: "supabase_admin",
    password: "test",
    persistent: false,
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    onLog: () => {},
  });
  await server.initialise();
  await server.start();

  try {
    await server.createDatabase("migrated");
    const admin = server.getPgClient("migrated", "127.0.0.1");
    await admin.connect();
    try {
      await admin.query(
        await readFile(join(root, "tests/supabase-shim.sql"), "utf8"),
      );
    } finally {
      await admin.end();
    }

    // Migrations run as `postgres`, which is not a superuser on Supabase either.
    const client = new Client({
      host: "127.0.0.1",
      port,
      user: "postgres",
      password: "test",
      database: "migrated",
    });
    await client.connect();
    try {
      const files = (await readdir(join(root, "migrations")))
        .filter((file) => file.endsWith(".sql"))
        .sort();
      for (const file of files) {
        const sql = await readFile(join(root, "migrations", file), "utf8");
        try {
          await client.query(sql);
        } catch (error) {
          throw new Error(`Migration ${file} failed`, { cause: error });
        }
      }
    } finally {
      await client.end();
    }
  } catch (error) {
    await server.stop();
    throw error;
  }

  project.provide("databasePort", port);
  return async () => {
    await server.stop();
    await rm(directory, { recursive: true, force: true });
  };
}
