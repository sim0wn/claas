import { getEnv } from "@/config";

const env = getEnv();

export function getAppUrl(): string {
  return env.BETTER_AUTH_URL;
}
