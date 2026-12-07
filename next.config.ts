import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  experimental: { authInterrupts: true },
  serverExternalPackages: ["@cdktf/hcl2json", "pino", "pino-pretty"],
};

export default nextConfig;
