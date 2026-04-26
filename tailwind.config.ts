import type { Config } from "tailwindcss";

/**
 * HeroUI v3 pulls in Tailwind and component styles via `@import "@heroui/styles"`
 * in `src/app/globals.css`. This file keeps a standard config entrypoint for
 * tooling; content paths mirror the app and MDX routes.
 */
export default {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
} satisfies Config;
