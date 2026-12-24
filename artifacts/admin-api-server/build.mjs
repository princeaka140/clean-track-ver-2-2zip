import { build } from "esbuild";

console.log("[build:admin-api] Bundling the Admin API...");

await build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  outfile: "dist/index.js",
  sourcemap: true,
  plugins: [
    {
      name: "external-npm-packages",
      setup(build) {
        build.onResolve({ filter: /^[^./]/ }, (args) => {
          if (args.path.startsWith("@workspace/")) return undefined;
          return { path: args.path, external: true };
        });
      },
    },
  ],
});

console.log("[build:admin-api] Build complete → dist/index.js");
