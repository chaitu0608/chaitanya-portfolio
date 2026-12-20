import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { MEET_URL, RESUME_PATH } from "./src/data/links.ts";

function utilityRedirects(): Plugin {
  return {
    name: "utility-redirects",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split("?")[0];
        if (url === "/meet" || url === "/meet/") {
          res.writeHead(302, { Location: MEET_URL });
          res.end();
          return;
        }
        if (url === "/resume" || url === "/resume/") {
          res.writeHead(302, { Location: RESUME_PATH });
          res.end();
          return;
        }
        next();
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  assetsInclude: ["**/*.pdf"],
  server: {
    host: "localhost",
    port: 8000,
  },
  plugins: [react(), utilityRedirects()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  build: {
    rolldownOptions: { output: { codeSplitting: { groups: [
      { name: "react-runtime", test: /node_modules\/(react|react-dom|scheduler)\//, priority: 20 },
      { name: "three-core", test: /three\/build\/three\.core\.js$/, priority: 20 },
      { name: "three-renderer", test: /three\/build\/three\.module\.js$/, priority: 20 },
    ] } } },
    target: "es2020",
    cssCodeSplit: true,
    sourcemap: false,
  },
});
