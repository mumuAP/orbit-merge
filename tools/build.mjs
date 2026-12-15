import { build } from "vite";
import fs from "node:fs";
if (process.argv.length !== 2) throw Error("Usage: node tools/build.mjs");
const output = await build({
  root: "web",
  base: "./",
  build: {
    outDir: "../docs",
    emptyOutDir: false,
    write: false,
    assetsInlineLimit: 1e7,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true, format: "iife" } },
  },
});
const files = output.output;
const html = files.find((x) => x.fileName === "index.html").source;
const css = files.find((x) => x.fileName.endsWith(".css")).source;
const js = files
  .find((x) => x.type === "chunk")
  .code.replace(/<\/script/gi, "<\\/script");
const page = html
  .replace(/\r\n?/g, "\n")
  .replace(/<script[^>]+src=.*?<\/script>/, "")
  .replace(/<link rel="stylesheet"[^>]+>/, () => "<style>" + css + "</style>")
  .replace("</body>", () => "<script>" + js + "</script></body>");
if (!page.includes("<style>") || page.includes('src="./assets'))
  throw Error("External assets");
const notices = ["@fontsource/orbitron", "@fontsource-variable/space-grotesk"]
  .map((n) => fs.readFileSync("node_modules/" + n + "/LICENSE", "utf8"))
  .join("\n");
fs.writeFileSync(
  "docs/index.html",
  page.replace(
    "</head>",
    () => "<!--\n" + notices.replaceAll("--", "—") + "\n--></head>",
  ),
);
fs.copyFileSync("web/public/favicon.svg", "docs/favicon.svg");
fs.copyFileSync("deployments/testnet.json", "docs/testnet.json");
console.log("Standalone HTML bytes", fs.statSync("docs/index.html").size);
