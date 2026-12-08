import * as z from "zod";

import { createLogger } from "@/lib/logger";

const envSchema = z.object({
  BETTER_AUTH_SECRET: z
    .string()
    .min(16)
    .default("MGoZ+BiX2JcFENxboJJZxmfw1xe+vvR6YboobpPhEoI="),
  BETTER_AUTH_URL: z.url().default("http://127.0.0.1:3000"),
  BLOB_READ_WRITE_TOKEN: z.string().optional(),
  BLOB_STORE_ID: z.string().optional(),
  DATABASE_URL: z.url(),
  RESEND_API_KEY: z.string().optional(),
  TERRAFORM_SANDBOX_IMAGE: z.string().optional(),
  TERRAFORM_WORKSPACE_DIR: z.string().default("/tmp/claas-deployments"),
  VERCEL_ENV: z
    .enum(["production", "preview", "development"])
    .default("development"),
  VERCEL_URL: z.hostname().optional(),
});

type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | undefined;

export function getEnv(): Env {
  if (cachedEnv) return cachedEnv;

  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    createLogger("env").error(
      { issues: z.flattenError(parsed.error).fieldErrors },
      "invalid environment variables",
    );
    throw new Error("Variáveis de ambiente inválidas.");
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}
