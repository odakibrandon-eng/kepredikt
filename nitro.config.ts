import { fileURLToPath } from 'node:url';
import { defineNitroConfig } from 'nitro/config';

const browser = (pkg: string) => fileURLToPath(new URL(`./node_modules/${pkg}/dist/index.browser.mjs`, import.meta.url));

export default defineNitroConfig({
  // Nitro bundles the final server separately from Vite, so it needs the same
  // explicit browser entries for packages without a Worker/default export.
  alias: {
    'safe-buffer': fileURLToPath(new URL('./src/shims/safe-buffer.ts', import.meta.url)),
    'rpc-websockets': browser('rpc-websockets'),
    '@solana/codecs': browser('@solana/codecs'),
    '@solana/codecs-core': browser('@solana/codecs-core'),
    '@solana/codecs-numbers': browser('@solana/codecs-numbers'),
    '@solana/codecs-strings': browser('@solana/codecs-strings'),
    '@solana/codecs-data-structures': browser('@solana/codecs-data-structures'),
    '@solana/errors': browser('@solana/errors'),
    '@solana/options': browser('@solana/options'),
  },
});