import { defineConfig } from "drizzle-kit";

import { getEnv } from "@/config";

export default defineConfig({
  dbCredentials: {
    url: getEnv().DATABASE_URL,
  },
  dialect: "postgresql",
  out: "./migrations",
  schema: "./src/schema.ts",
});
