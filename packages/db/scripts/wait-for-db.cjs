const net = require("node:net");

const DEFAULT_TIMEOUT_MS = 60_000;
const RETRY_DELAY_MS = 1_000;

function getDatabaseEndpoint() {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not set.");
  }

  const url = new URL(databaseUrl);

  return {
    host: url.hostname,
    port: Number(url.port || 5432),
  };
}

function waitForTcpConnection({ host, port }) {
  const deadline = Date.now() + Number(process.env.DB_WAIT_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    const tryConnect = () => {
      const socket = net.createConnection({ host, port });

      socket.once("connect", () => {
        socket.end();
        resolve();
      });

      socket.once("error", () => {
        socket.destroy();

        if (Date.now() >= deadline) {
          reject(new Error(`Timed out waiting for database at ${host}:${port}.`));
          return;
        }

        setTimeout(tryConnect, RETRY_DELAY_MS);
      });
    };

    tryConnect();
  });
}

async function main() {
  const endpoint = getDatabaseEndpoint();

  console.log(`Waiting for database at ${endpoint.host}:${endpoint.port}...`);
  await waitForTcpConnection(endpoint);
  console.log("Database is reachable.");
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
