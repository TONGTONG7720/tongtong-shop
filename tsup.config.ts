import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    worker: "src/worker/index.ts",
    seed: "prisma/seed.ts",
    "add-comments": "prisma/add-comments.ts",
    "import-settings": "prisma/import-settings.ts",
  },
  outDir: "dist",
  format: ["cjs"],
  platform: "node",
  target: "node22",
  splitting: false,
  clean: false,
  external: ["@prisma/client", "mariadb", "@prisma/adapter-mariadb", "ioredis"],
  banner: {
    js: 'const __import_meta_url = require("url").pathToFileURL(__filename).href;',
  },
  define: {
    "import.meta.url": "__import_meta_url",
  },
});
