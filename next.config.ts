import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  output: "standalone",
  allowedDevOrigins: ["192.168.1.6", "localhost", "127.0.0.1"],
  turbopack: {
    root: rootDir,
  },
};

export default nextConfig;
