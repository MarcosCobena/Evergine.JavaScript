import { defineConfig } from "vite";

// The engine is a dependency like any other, built once with `npm run engine` into .engine/: Vite serves it, and
// copies it into the build, as static files from the root of the site.
export default defineConfig({
  base: "./",
  publicDir: ".engine/wwwroot",
  server: { port: 5173 },
});
