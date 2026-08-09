import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdf-parse", "@google-cloud/storage"],
};

export default nextConfig;
