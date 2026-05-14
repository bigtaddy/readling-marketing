# readling-marketing

Static marketing site for Readling, built with Astro. Russian-first landing
page with a Supabase-backed waitlist form.

Deployed to `mishki.net` on Cloudflare Pages.

## Stack

- **Astro 4** — static-site generator, zero JS by default
- **@supabase/supabase-js** — submits waitlist signups to `public.waitlist`
- Plain CSS (no framework) to keep the bundle tiny

## Local development

```bash
npm install
cp .env.example .env             # fill in PUBLIC_SUPABASE_URL / PUBLIC_SUPABASE_ANON_KEY
npm run dev                      # http://localhost:4321
```

## Build

```bash
npm run build                    # → ./dist
npm run preview
```

## Deploy

Cloudflare Pages → connect Git repo → build command `npm run build`,
output directory `dist`. Set the two `PUBLIC_*` env vars in the Pages dashboard.

## Notes

- The anon key is safe to expose; RLS on `public.waitlist` only allows INSERTs.
- Localised in Russian first; English and other locales can be added later via
  `src/pages/en/index.astro` etc.
