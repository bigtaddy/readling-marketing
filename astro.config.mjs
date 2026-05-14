import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://mishki.net',
  output: 'static',
  build: {
    inlineStylesheets: 'auto',
  },
  vite: {
    define: {
      // Re-expose env vars at build time so the inline waitlist script can
      // talk to Supabase. Anon key is safe to ship to the browser.
      __SUPABASE_URL__: JSON.stringify(process.env.PUBLIC_SUPABASE_URL ?? ''),
      __SUPABASE_ANON_KEY__: JSON.stringify(process.env.PUBLIC_SUPABASE_ANON_KEY ?? ''),
    },
  },
});
