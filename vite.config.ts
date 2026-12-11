// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { fileURLToPath } from "node:url";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

const browser = (pkg: string) => fileURLToPath(new URL(`./node_modules/${pkg}/dist/index.browser.mjs`, import.meta.url));

export default defineConfig({
  // Solana packages publish browser/node exports only; Workers use the browser builds.
  // Solana's websocket dependency has only browser/node exports; the browser build runs on Workers.
  vite: {
    resolve: {
      alias: [
      { find: /^safe-buffer$/, replacement: fileURLToPath(new URL("./src/shims/safe-buffer.ts", import.meta.url)) },
      { find: /^rpc-websockets$/, replacement: browser("rpc-websockets") },
      { find: /^@solana\/codecs$/, replacement: browser("@solana/codecs") },
      { find: /^@solana\/codecs-core$/, replacement: browser("@solana/codecs-core") },
      { find: /^@solana\/codecs-numbers$/, replacement: browser("@solana/codecs-numbers") },
      { find: /^@solana\/codecs-strings$/, replacement: browser("@solana/codecs-strings") },
      { find: /^@solana\/codecs-data-structures$/, replacement: browser("@solana/codecs-data-structures") },
      { find: /^@solana\/errors$/, replacement: browser("@solana/errors") },
      { find: /^@solana\/options$/, replacement: browser("@solana/options") },
      ],
    },
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
