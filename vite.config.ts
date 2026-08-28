/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from "vite";
import { cpSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { sites } from "@openai/sites-vite-plugin";

const workerEntrypoint = `
const fetchAsset = async (request, env) => {
  const assets = env.ASSETS ?? env.STATIC;
  if (!assets) return new Response("Static asset binding is not configured.", { status: 500 });
  const response = await assets.fetch(request);
  if (response.status !== 404) return response;
  return assets.fetch(new Request(new URL("/index.html", request.url), request));
};
export default { fetch: fetchAsset };
`;

function siteWorker(): Plugin {
  return {
    name: "accesscart-site-worker",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "server/index.js", source: workerEntrypoint });
    },
    writeBundle(options) {
      const outDir = resolve(options.dir ?? "dist");
      const publicDir = resolve(outDir, "server/public");
      mkdirSync(publicDir, { recursive: true });
      cpSync(resolve(outDir, "index.html"), resolve(publicDir, "index.html"));
      cpSync(resolve(outDir, "assets"), resolve(publicDir, "assets"), { recursive: true });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), sites(), siteWorker()],
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test-setup.ts"],
    globals: true,
  },
});
