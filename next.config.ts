import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdf-parse", "pdfkit", "@google-cloud/storage"],
};

export default nextConfig;
