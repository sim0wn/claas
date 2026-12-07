import { getEnv } from "@/config";

/** URL pública da aplicação (base de links em e-mails e do better-auth). */
export function getAppUrl(): string {
  const env = getEnv();
  return env.VERCEL_URL ? `https://${env.VERCEL_URL}` : env.BETTER_AUTH_URL;
}
