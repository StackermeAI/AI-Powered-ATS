const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

function parseEnvFile(content) {
  const env = {};

  for (const rawLine of content.split(/\r?\n/)) {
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

    value = value.replace(/\\n/g, "\n");
    env[key] = value;
  }

  return env;
}

function loadRootEnv() {
  const rootEnvPath = path.resolve(__dirname, "..", "..", "..", ".env");

  if (!fs.existsSync(rootEnvPath)) {
    return;
  }

  const parsedEnv = parseEnvFile(fs.readFileSync(rootEnvPath, "utf8"));

  for (const [key, value] of Object.entries(parsedEnv)) {
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadRootEnv();

function buildBinPath() {
  const rootDir = path.resolve(__dirname, "..", "..", "..");
  const packageDir = path.resolve(__dirname, "..");
  const binDirs = [
    path.join(rootDir, "node_modules", ".bin"),
    path.join(packageDir, "node_modules", ".bin"),
  ];

  return binDirs.filter((binDir) => fs.existsSync(binDir)).join(path.delimiter);
}

const [command, ...args] = process.argv.slice(2);

if (!command) {
  console.error("Missing command to run.");
  process.exit(1);
}

const result = spawnSync(command, args, {
  stdio: "inherit",
  shell: process.platform === "win32",
  env: {
    ...process.env,
    PATH: [buildBinPath(), process.env.PATH || ""].filter(Boolean).join(path.delimiter),
  },
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

process.exit(result.status ?? 1);
