import * as fs from "node:fs";
import * as path from "node:path";

import { defineConfig } from "prisma/config";

const DEFAULT_DATABASE_URL =
  "postgresql://postgres:1234@localhost:5432/ats_db?schema=public";

function loadRootEnv() {
  const rootEnvPath = path.resolve(__dirname, "..", "..", ".env");

  if (!fs.existsSync(rootEnvPath)) {
    return;
  }

  const lines = fs.readFileSync(rootEnvPath, "utf8").split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line || line.startsWith("#")) {
      continue;
    }

    const separatorIndex = line.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (value && (process.env[key] === undefined || process.env[key] === "")) {
      process.env[key] = value.replace(/\\n/g, "\n");
    }
  }
}

loadRootEnv();

if (!process.env.DATABASE_URL?.trim()) {
  process.env.DATABASE_URL = DEFAULT_DATABASE_URL;
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "node ./scripts/with-root-env.cjs tsx src/seed.ts",
  },
});
