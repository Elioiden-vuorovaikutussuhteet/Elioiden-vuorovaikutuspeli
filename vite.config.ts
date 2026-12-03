import react from "@vitejs/plugin-react";
import { defineConfig, configDefaults } from "vitest/config";

const baseExclude = ["tests/playwright/**", ...configDefaults.exclude];

//vite.dev/config/
export default defineConfig({
  define: {
    __BUILD_DATE__: JSON.stringify(
      new Date().toLocaleString("sv-SE", {
        timeZone: "Europe/Helsinki",
      }),
    ),
  },
  plugins: [react()],
  //Remove all console calls from production (when using npm build)
  build: {
    rolldownOptions: {
      output: {
        minify: {
          compress: {
            dropConsole: true,
          },
        },
      },
    },
  },
  server: {
    proxy: {
      "/api": {
        target: process.env.VITE_API_TARGET || "http://localhost:3000",
        changeOrigin: true,
      },
    },
    watch: {
      usePolling: true,
    },
  },
  test: {
    restoreMocks: true,
    silent: false,
    reporters: ["verbose"],
    exclude: baseExclude,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["src/**/*.{ts,tsx}", "server/**/*.{ts,tsx}"],
      exclude: ["src/main.tsx", "src/game/data/**", "tests/playwright/**"],
    },
    projects: [
      {
        extends: true,
        test: {
          name: "server",
          environment: "node",
          include: ["tests/server/**/*.test.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "client",
          environment: "jsdom",
          exclude: ["tests/server/**", ...baseExclude],
        },
      },
    ],
  },
});