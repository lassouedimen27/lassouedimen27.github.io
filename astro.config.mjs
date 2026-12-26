// @ts-check
import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import { resolveConfig } from './scripts/config.mjs';

const mode = process.argv.includes('dev') ? 'development' : 'production';
const cfg = resolveConfig(mode);

export default defineConfig({
  site: cfg.siteUrl,
  base: cfg.base,
  trailingSlash: 'ignore',
  integrations: [preact()],
  devToolbar: { enabled: false }, // it covers the bottom of the dashboard
  vite: {
    // Values the pages read through import.meta.env (resolved once, here).
    define: {
      'import.meta.env.SITE_SUPABASE_URL': JSON.stringify(cfg.supabaseUrl),
      'import.meta.env.SITE_SUPABASE_ANON_KEY': JSON.stringify(cfg.supabaseAnonKey),
      'import.meta.env.SITE_MEDIA_BASE': JSON.stringify(cfg.mediaBase),
    },
  },
});
