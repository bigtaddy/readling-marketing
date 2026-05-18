import { defineConfig } from 'astro/config';

// https://astro.build/config
export default defineConfig({
  site: 'https://mishki.net',
  output: 'static',
  build: {
    inlineStylesheets: 'auto',
  },
});
