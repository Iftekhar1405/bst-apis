import { build } from "esbuild";

build({
  entryPoints: ["src/tsx/*.tsx"],
  bundle: false,
  platform: "node",
  target: "es2022",
  format: "cjs",
  jsx: "automatic", // or "transform" for React.createElement
  outdir: "dist/tsx/",
  sourcemap: true,
  minify: false,
  loader: {
    ".tsx": "tsx",
    ".ts": "ts",
    ".js": "js",
    ".json": "json",
  },
}).catch(() => process.exit(1));