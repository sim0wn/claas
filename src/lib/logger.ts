import pino from "pino";

const isDevelopment = process.env.NODE_ENV === "development";

export const logger = pino({
  base: { service: "claas" },
  level: process.env.LOG_LEVEL ?? (isDevelopment ? "debug" : "info"),
  redact: {
    censor: "[REDACTED]",
    paths: [
      "*.secretKey",
      "*.sessionToken",
      "*.accessKeyId",
      "*.password",
      "*.token",
    ],
  },
  ...(isDevelopment && {
    transport: { options: { colorize: true }, target: "pino-pretty" },
  }),
});

export function createLogger(module: string) {
  return logger.child({ module });
}
