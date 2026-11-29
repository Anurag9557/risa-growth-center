import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Bundle the seed CSVs and schema with the serverless functions that load them.
  outputFileTracingIncludes: {
    "/api/setup": ["./data/seed/**", "./db/schema.sql"],
  },
};

export default nextConfig;
