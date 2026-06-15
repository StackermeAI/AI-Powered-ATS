/// <reference types="node" />

import * as fs from "node:fs";
import * as path from "node:path";
import { defineConfig } from "prisma/config";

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

    if (process.env[key] === undefined) {
      process.env[key] = value.replace(/\\n/g, "\n");
    }
  }
}

loadRootEnv();

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "node ./scripts/with-root-env.cjs tsx src/seed.ts",
  },
});
