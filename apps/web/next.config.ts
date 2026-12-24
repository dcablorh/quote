import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@sealquote/domain", "@sealquote/stellar", "@sealquote/ui"],
  experimental: {
    serverActions: { bodySizeLimit: "1mb" },
  },
};

export default nextConfig;
