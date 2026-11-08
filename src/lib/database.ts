import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePostgres } from "drizzle-orm/node-postgres";

import { getEnv } from "@/config";
import { relations } from "@/schema";

const env = getEnv();

export const database =
  process.env.NODE_ENV != "production"
    ? drizzlePostgres(env.DATABASE_URL, { relations })
    : drizzleNeon(env.DATABASE_URL, { relations });
