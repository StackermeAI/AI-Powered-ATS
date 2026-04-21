import { Buffer } from "node:buffer";
import net from "node:net";
import tls from "node:tls";

import type { EmailDeliveryMessage, EmailDeliveryResult, EmailProvider } from "./email.types";

type SmtpConfig = {
  fromAddress: string;
  fromName: string | null;
  host: string;
  password: string | null;
  port: number;
  secure: boolean;
  username: string | null;
};

type SmtpResponse = {
  code: number;
  lines: string[];
};

function getOptionalEnv(name: string) {
  const value = process.env[name]?.trim();

  return value ? value : undefined;
}

function getSmtpConfig(): SmtpConfig | null {
  const host = getOptionalEnv("EMAIL_SMTP_HOST");
  const fromAddress = getOptionalEnv("EMAIL_FROM_ADDRESS");

  if (!host || !fromAddress) {
    return null;
  }

  const rawPort = getOptionalEnv("EMAIL_SMTP_PORT");
  const parsedPort = rawPort ? Number.parseInt(rawPort, 10) : Number.NaN;
  const port = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 1025;
  const secure = (getOptionalEnv("EMAIL_SMTP_SECURE") ?? "false").toLowerCase() === "true";

  return {
    fromAddress,
    fromName: getOptionalEnv("EMAIL_FROM_NAME") ?? null,
    host,
    password: getOptionalEnv("EMAIL_SMTP_PASSWORD") ?? null,
    port,
    secure,
    username: getOptionalEnv("EMAIL_SMTP_USERNAME") ?? null,
  };
}

function normalizeHeaderValue(value: string) {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function formatFromHeader(config: SmtpConfig) {
  const address = normalizeHeaderValue(config.fromAddress);

  if (!config.fromName) {
    return `<${address}>`;
  }

  return `"${normalizeHeaderValue(config.fromName)}" <${address}>`;
}

function createPlainTextMessage(config: SmtpConfig, message: EmailDeliveryMessage, messageId: string) {
  return [
    `From: ${formatFromHeader(config)}`,
    `To: ${normalizeHeaderValue(message.to)}`,
    `Subject: ${normalizeHeaderValue(message.subject)}`,
    `Message-ID: ${messageId}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    message.text,
  ].join("\r\n");
}

function createMultipartMessage(config: SmtpConfig, message: EmailDeliveryMessage, messageId: string) {
  const boundary = `boundary_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;

  return [
    `From: ${formatFromHeader(config)}`,
    `To: ${normalizeHeaderValue(message.to)}`,
    `Subject: ${normalizeHeaderValue(message.subject)}`,
    `Message-ID: ${messageId}`,
    `Date: ${new Date().toUTCString()}`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="utf-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    message.text,
    "",
    `--${boundary}`,
    'Content-Type: text/html; charset="utf-8"',
    "Content-Transfer-Encoding: 8bit",
    "",
    message.html,
    "",
    `--${boundary}--`,
  ].join("\r\n");
}

function buildMimeMessage(config: SmtpConfig, message: EmailDeliveryMessage, messageId: string) {
  return message.html
    ? createMultipartMessage(config, message, messageId)
    : createPlainTextMessage(config, message, messageId);
}

function createMessageId(config: SmtpConfig) {
  const domain = config.fromAddress.split("@")[1] ?? "localhost";

  return `<${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 10)}@${domain}>`;
}

async function connectSocket(config: SmtpConfig) {
  return new Promise<net.Socket | tls.TLSSocket>((resolve, reject) => {
    const onError = (error: Error) => {
      reject(error);
    };

    if (config.secure) {
      const socket = tls.connect(
        {
          host: config.host,
          port: config.port,
          servername: config.host,
        },
        () => {
          socket.off("error", onError);
          resolve(socket);
        },
      );

      socket.once("error", onError);
      return;
    }

    const socket = net.createConnection(
      {
        host: config.host,
        port: config.port,
      },
      () => {
        socket.off("error", onError);
        resolve(socket);
      },
    );

    socket.once("error", onError);
  });
}

async function createSmtpSession(config: SmtpConfig) {
  const socket = await connectSocket(config);
  let buffer = "";
  let pending:
    | {
        lines: string[];
        reject: (error: Error) => void;
        resolve: (response: SmtpResponse) => void;
      }
    | null = null;

  const finalizePending = (response: SmtpResponse) => {
    const current = pending;
    pending = null;
    current?.resolve(response);
  };

  const failPending = (error: Error) => {
    const current = pending;
    pending = null;
    current?.reject(error);
  };

  const processBuffer = () => {
    while (pending) {
      const newlineIndex = buffer.indexOf("\n");

      if (newlineIndex === -1) {
        return;
      }

      const line = buffer.slice(0, newlineIndex).replace(/\r$/, "");
      buffer = buffer.slice(newlineIndex + 1);
      pending.lines.push(line);

      if (/^\d{3} /.test(line)) {
        finalizePending({
          code: Number.parseInt(line.slice(0, 3), 10),
          lines: [...pending.lines],
        });
      }
    }
  };

  socket.setEncoding("utf8");
  socket.on("data", (chunk: string) => {
    buffer += chunk;
    processBuffer();
  });
  socket.on("error", (error) => {
    failPending(error);
  });
  socket.on("close", () => {
    failPending(new Error("SMTP connection closed unexpectedly."));
  });

  const readResponse = async () => {
    if (pending) {
      throw new Error("SMTP response already pending.");
    }

    return new Promise<SmtpResponse>((resolve, reject) => {
      pending = {
        lines: [],
        reject,
        resolve,
      };
      processBuffer();
    });
  };

  const writeLine = (value: string) => {
    socket.write(`${value}\r\n`);
  };

  const sendCommand = async (command: string, expectedCodes: number[]) => {
    writeLine(command);
    const response = await readResponse();

    if (!expectedCodes.includes(response.code)) {
      throw new Error(response.lines.join(" "));
    }

    return response;
  };

  const sendData = async (data: string, expectedCodes: number[]) => {
    const normalized = data
      .replace(/\r?\n/g, "\r\n")
      .split("\r\n")
      .map((line) => (line.startsWith(".") ? `.${line}` : line))
      .join("\r\n");

    socket.write(`${normalized}\r\n.\r\n`);
    const response = await readResponse();

    if (!expectedCodes.includes(response.code)) {
      throw new Error(response.lines.join(" "));
    }

    return response;
  };

  const close = () => {
    if (!socket.destroyed) {
      socket.end();
    }
  };

  return {
    close,
    readResponse,
    sendCommand,
    sendData,
  };
}

export class SmtpEmailProvider implements EmailProvider {
  constructor(private readonly config: SmtpConfig) {}

  async deliver(message: EmailDeliveryMessage): Promise<EmailDeliveryResult> {
    const session = await createSmtpSession(this.config);

    try {
      const greeting = await session.readResponse();

      if (greeting.code !== 220) {
        throw new Error(greeting.lines.join(" "));
      }

      await session.sendCommand(`EHLO ${process.env.EMAIL_SMTP_HELO_HOST ?? "localhost"}`, [250]);

      if (this.config.username && this.config.password) {
        await session.sendCommand("AUTH LOGIN", [334]);
        await session.sendCommand(Buffer.from(this.config.username).toString("base64"), [334]);
        await session.sendCommand(Buffer.from(this.config.password).toString("base64"), [235]);
      }

      await session.sendCommand(`MAIL FROM:<${this.config.fromAddress}>`, [250]);
      await session.sendCommand(`RCPT TO:<${message.to}>`, [250, 251]);
      await session.sendCommand("DATA", [354]);

      const messageId = createMessageId(this.config);
      const mime = buildMimeMessage(this.config, message, messageId);
      await session.sendData(mime, [250]);
      await session.sendCommand("QUIT", [221]);

      return {
        messageId,
        mode: "smtp",
      };
    } finally {
      session.close();
    }
  }
}

export class LogEmailProvider implements EmailProvider {
  async deliver(message: EmailDeliveryMessage): Promise<EmailDeliveryResult> {
    const messageId = `<log.${Date.now().toString(36)}.${Math.random().toString(36).slice(2, 10)}@local>`;

    console.info(
      JSON.stringify({
        emailDelivery: {
          html: message.html,
          messageId,
          subject: message.subject,
          text: message.text,
          to: message.to,
          transport: "log",
        },
      }),
    );

    return {
      messageId,
      mode: "log",
    };
  }
}

export function createEmailProvider() {
  const config = getSmtpConfig();

  if (!config) {
    return new LogEmailProvider();
  }

  return new SmtpEmailProvider(config);
}
