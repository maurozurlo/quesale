import type {NextConfig} from "next";

const nextConfig: NextConfig = {
  // The repo root has its own package-lock.json (for concurrently/wait-on);
  // pin Turbopack to this app so it doesn't guess the wrong workspace root.
  turbopack: {
    root: __dirname,
  },
  // Don't generate AGENTS.md on `next dev`.
  agentRules: false,
  async redirects() {
    return [{source: "/signup", destination: "/perfil", permanent: false}];
  },
};

export default nextConfig;
