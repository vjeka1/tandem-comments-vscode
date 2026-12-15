import { build } from "esbuild";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";

const prod = process.argv[2] === "production";

rmSync("dist", { recursive: true, force: true });
mkdirSync("dist", { recursive: true });

await build({
  entryPoints: ["src/vscode/extension.ts"],
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node18",
  outfile: "dist/extension.js",
  external: ["vscode"],
  sourcemap: !prod,
  minify: prod,
  logLevel: "info",
});

await build({
  entryPoints: ["src/webview/main.ts"],
  bundle: true,
  platform: "browser",
  format: "iife",
  target: "es2020",
  outfile: "dist/webview.js",
  sourcemap: !prod,
  minify: prod,
  logLevel: "info",
});

await build({
  entryPoints: ["src/webview/preview.ts"],
  bundle: true,
  platform: "browser",
  format: "iife",
  target: "es2020",
  outfile: "dist/preview.js",
  sourcemap: !prod,
  minify: prod,
  logLevel: "info",
});

copyFileSync("src/webview/main.css", "dist/webview.css");
copyFileSync("src/webview/preview.css", "dist/preview.css");
console.log(`Built ${prod ? "production" : "development"} bundles in dist/`);
