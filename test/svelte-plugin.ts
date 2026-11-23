import Bun from "bun";
import { compile, compileModule } from "svelte/compiler";
import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";

/**
 * Bun runtime plugin for testing Svelte packages without a bundler:
 * - `.svelte` files are compiled client-side (TS in <script> stripped first)
 * - `.svelte.ts` modules are compiled so runes ($state etc.) work
 * - `.css.ts` vanilla-extract modules are stubbed (no CSS emission in tests);
 *   `.css` imports resolve to their `.css.ts` source
 *
 * Based on the approach of bun-plugin-svelte, kept local so the test harness
 * stays dependency-free.
 */

const transpiler = new Bun.Transpiler({ loader: "ts" });

function stripScriptTypes(source: string): string {
  return source.replace(
    /<script([^>]*)>([\s\S]*?)<\/script>/g,
    (match, attrs: string, body: string) => {
      if (!/lang=["']ts["']/.test(attrs)) return match;
      return `<script${attrs.replace(/\s*lang=["']ts["']/, "")}>${transpiler.transformSync(body)}</script>`;
    },
  );
}

export function registerSvelteTestPlugin(): void {
  Bun.plugin({
    name: "xzsv-svelte-test",
    setup(build) {
      build.onResolve({ filter: /\.css$/ }, (args) => {
        if (args.namespace !== "file") return undefined;
        const resolved = resolve(dirname(args.importer), args.path);
        const source = `${resolved}.ts`;
        if (!resolved.endsWith(".css") || !existsSync(source)) return undefined;
        return { path: source, namespace: "file" };
      });

      build.onLoad({ filter: /\.css\.ts$/ }, async (args) => {
        const source = await Bun.file(args.path).text();
        const names = [...source.matchAll(/export\s+(?:const|function)\s+(\w+)/g)].map(
          (match) => match[1]!,
        );
        return {
          contents: names.map((name) => `export const ${name} = () => "${name}";`).join("\n"),
          loader: "js",
        };
      });

      build.onLoad({ filter: /\.svelte\.ts$/ }, async (args) => {
        const source = await Bun.file(args.path).text();
        const result = compileModule(transpiler.transformSync(source), {
          filename: args.path,
          generate: "client",
        });
        return { contents: result.js.code, loader: "js" };
      });

      build.onLoad({ filter: /\.svelte$/ }, async (args) => {
        const raw = await Bun.file(args.path).text();
        const result = compile(stripScriptTypes(raw), {
          filename: args.path,
          generate: "client",
        });
        return { contents: result.js.code, loader: "js" };
      });
    },
  });
}
