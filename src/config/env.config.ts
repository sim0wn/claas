import * as z from "zod";

const envSchema = z.object({
  BETTER_AUTH_SECRET: z
    .string()
    .min(16)
    .default("MGoZ+BiX2JcFENxboJJZxmfw1xe+vvR6YboobpPhEoI="),
  BETTER_AUTH_URL: z.url().default("http://127.0.0.1:3000"),
  DATABASE_URL: z.url(),
  RESEND_API_KEY: z.string().optional(),
  TERRAFORM_EXECUTOR_TOKEN: z.string().optional(),
  TERRAFORM_EXECUTOR_URL: z.url().optional(),
  TERRAFORM_WORKSPACE_DIR: z.string().default("/tmp/claas-deployments"),
});

type Env = z.infer<typeof envSchema>;

let cachedEnv: Env;

export function getEnv(): Env {
  try {
    if (!cachedEnv) {
      cachedEnv = envSchema.parse(process.env);
    }
  } catch (error) {
    console.error("Invalid environment variables:", error);
  }
  return cachedEnv;
}
