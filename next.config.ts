import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // El diseño del cartón sube logo y fondo (hasta 2 MB cada uno) en la misma acción.
  experimental: { serverActions: { bodySizeLimit: "5mb" } },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
