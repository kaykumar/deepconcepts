import type { NextConfig } from "next";

const config: NextConfig = {
  // A stray package-lock.json in the home directory otherwise pulls the
  // workspace root up to ~/.
  turbopack: { root: import.meta.dirname },
};

export default config;
