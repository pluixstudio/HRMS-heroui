import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  /** Hides the dev build/activity badge (e.g. “1 Issue”) in the corner. */
  devIndicators: false,
  async headers() {
    return [
      {
        source: "/api/auth/:path*",
        headers: [{ key: "Cache-Control", value: "no-store" }],
      },
    ];
  },
  async redirects() {
    return [
      { source: "/employees", destination: "/people/employees", permanent: false },
      { source: "/time", destination: "/time/leave-requests", permanent: false },
      { source: "/documents", destination: "/documents/templates", permanent: false },
      { source: "/recruitment", destination: "/recruitment/jobs", permanent: false },
      { source: "/hr-onboarding", destination: "/people/onboarding", permanent: false },
      { source: "/performance", destination: "/performance/probation", permanent: false },
      { source: "/settings", destination: "/settings/company", permanent: false },
    ];
  },
};

export default nextConfig;
