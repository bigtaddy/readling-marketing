# Cloudflare Pages deployment guide — `readling-marketing`

Step-by-step guide for deploying the Astro marketing site to Cloudflare
Pages on the apex domain `mishki.net`. Assumes Supabase is already
deployed (the waitlist form writes into `public.waitlist`).

If you're allergic to GUIs, jump to [TL;DR script](#tldr-script).

---

## 0. Prerequisites

You need:

- A Cloudflare account with `mishki.net` in DNS
- A GitHub or GitLab repo for `readling-marketing`
- The two Supabase values: project URL + anon key
- Node 20+ locally
- 5 minutes

The marketing site is a 100% static Astro build, no server-side rendering.
That makes Cloudflare Pages an effortless host for it.

---

## 1. Push the repo to GitHub

```bash
cd readling-marketing
git init
git add .
git commit -m "feat: initial marketing site stub"
git branch -M main
git remote add origin git@github.com:<you>/readling-marketing.git
git push -u origin main
```

---

## 2. Create the Pages project

Cloudflare → **Workers & Pages → Create → Pages → Connect to Git**.

Pick `readling-marketing`. Settings:

| Field | Value |
| --- | --- |
| **Project name** | `readling-marketing` |
| **Production branch** | `main` |
| **Framework preset** | Astro |
| **Build command** | `npm ci && npm run build` |
| **Build output directory** | `dist` |
| **Root directory** | `/` |
| **Node version** | `20` (set via env var `NODE_VERSION=20`) |

Save. The first build will succeed once env vars are set in step 3.

---

## 3. Set environment variables

Cloudflare → **readling-marketing → Settings → Environment variables → Production**:

| Name | Value |
| --- | --- |
| `PUBLIC_SUPABASE_URL` | `https://<project-ref>.supabase.co` |
| `PUBLIC_SUPABASE_ANON_KEY` | `<anon-key>` |
| `NODE_VERSION` | `20` |

Astro inlines variables prefixed with `PUBLIC_` into the client bundle at
build time, so the waitlist form ships with them already baked in.

After saving, **Deployments → Retry deployment**.

---

## 4. Hook up the apex domain `mishki.net`

Cloudflare → **readling-marketing → Custom domains → Set up a custom domain**:

- Domain: `mishki.net` (the apex)
- Save.

Cloudflare automatically creates the apex `CNAME` flattening record. While
you're in DNS, also add a redirect for the `www` subdomain:

**DNS → Records → Add record**:

- Type `CNAME`, Name `www`, Target `readling-marketing.pages.dev`, Proxy on.

Then **Rules → Redirect Rules → Create rule**:

- Name: `www → apex`
- When: `Hostname equals www.mishki.net`
- Then: Static → 301 → `https://mishki.net${http.request.uri.path}`

Verify:

```bash
curl -I https://mishki.net
# HTTP/2 200

curl -I https://www.mishki.net
# HTTP/2 301
# location: https://mishki.net/
```

---

## 5. Smoke-test the waitlist

1. Visit `https://mishki.net`. The Russian landing page renders.
2. Enter `you@example.com` in the waitlist form. Click `Записаться`.
3. Status row should show `Готово! Мы напишем тебе.` in green.
4. In Supabase → **Table Editor → waitlist** → confirm the row appeared
   with the email, language (if `?lang=ru` was on the URL), and source.

If the form silently fails or shows `Сервис временно недоступен`:
- Open DevTools → Network → look at the POST to
  `<supabase>.supabase.co/rest/v1/waitlist`. The status code tells you
  what's wrong:
- 401 / 403 → RLS policy is missing the `INSERT` policy for `anon`. The
  shipped `0002_waitlist.sql` migration installs it; verify it ran.
- 404 → table doesn't exist; the migration didn't apply.
- CORS error → Supabase project URL has a typo in the Pages env vars.

Submit the same email twice. The second submission should *also* show
success — that's deliberate (the form swallows `23505 unique_violation`
so we don't leak which emails are already on the list).

---

## 6. Add SEO + sitemap (recommended before launch)

The shipped scaffold ships with Open Graph + Twitter meta but no sitemap
or `robots.txt` linking. Add the official Astro sitemap integration:

```bash
cd readling-marketing
npx astro add sitemap
```

This adds `@astrojs/sitemap` and writes the integration block. Your
`public/robots.txt` already references `https://mishki.net/sitemap.xml`,
so once the integration generates one on each build, search engines find it.

Verify after the next deploy:

```bash
curl https://mishki.net/sitemap-index.xml
# <?xml version="1.0" encoding="UTF-8"?>
# <sitemapindex ...>
```

---

## 7. Analytics

Two options, pick one (or both):

- **Cloudflare Web Analytics** (free, privacy-respecting, no cookie banner
  needed): **Analytics & Logs → Web Analytics → Add a site → mishki.net**.
  Cloudflare auto-injects the snippet because the site is on Pages —
  literally no code change.
- **PostHog** (same project as the web app, or a separate one for
  marketing-only): paste the `posthog.init(...)` snippet into
  `src/layouts/Base.astro`. Use `<script is:inline>` so Astro doesn't
  mangle it. Pre-launch this is optional; Cloudflare Web Analytics is
  enough.

Skip Google Analytics unless you have a specific reason — it triggers
cookie-banner obligations under Russian and EU rules and adds nothing
useful for a static landing page.

---

## 8. Set up alerts

**Cloudflare → readling-marketing → Settings → Notifications**:

- Notify on deploy failure (email or Slack).

**Supabase → Database → Webhooks** (optional):

- Trigger a Slack webhook on every `INSERT INTO public.waitlist`. Lets
  you celebrate every signup in real time.

---

## 9. Common pitfalls

- **Build fails with "Cannot find module 'astro'"** → `Build command` should
  start with `npm ci`. Astro is in `devDependencies` but Cloudflare Pages
  installs both by default.
- **Form submits but no row appears in `waitlist`** → `0002_waitlist.sql`
  didn't apply. Run `supabase db push` again.
- **`PUBLIC_SUPABASE_URL` undefined at runtime** → in Astro, only env vars
  prefixed `PUBLIC_` are exposed to client scripts. Don't rename them
  to `VITE_*` (that's for the web app, which is Vite-based).
- **Apex domain doesn't proxy through Cloudflare** → if you registered the
  domain elsewhere and pointed nameservers at Cloudflare, the apex record
  is created automatically when you click "Set up custom domain". If you
  see a non-Cloudflare IP in DNS, delete it.
- **CSP blocks the inline waitlist script** → there's no CSP shipped in
  Sprint 0. If/when you add one, allow `connect-src` to your Supabase URL
  and `script-src 'self' 'unsafe-inline'` (or hash the inline script).
- **Robots disallow everything** → check `public/robots.txt`. Pre-launch
  you may want to set `Disallow: /` to keep search engines away until
  launch; flip to `Allow: /` on launch day.

---

## 10. Pre-launch checklist

Before you flip the marketing site public:

- [ ] All `<title>`, `<meta description>`, OG tags say "Readling" (or your
      final name) consistently.
- [ ] Favicon renders in tabs at 16, 32, and 192px.
- [ ] Lighthouse score: Performance ≥ 95, Accessibility ≥ 95, SEO ≥ 95.
- [ ] Russian copy proofread by a native speaker.
- [ ] Privacy policy + ToS pages added (`/privacy`, `/terms`) — required
      before you start collecting emails to comply with Russian
      No. 152-FZ ("On Personal Data") and EU GDPR.
- [ ] Cloudflare Web Analytics enabled.
- [ ] Slack webhook on new waitlist signup wired up (optional but
      motivating).
- [ ] `robots.txt` allows `/`, sitemap is reachable.
- [ ] First email sent to the waitlist has a confirmed sender domain
      (SPF, DKIM, DMARC) — set up via Resend / Postmark / SES, not via
      Supabase's built-in SMTP.

---

## TL;DR script

```bash
# 1. Push readling-marketing to GitHub.

# 2. Cloudflare → Pages → Create → Connect to Git → readling-marketing.
#    Framework preset = Astro, output = "dist", NODE_VERSION = 20.

# 3. Settings → Environment variables → Production:
#       PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
#       PUBLIC_SUPABASE_ANON_KEY=<anon-key>
#    Retry deployment.

# 4. Custom domains → mishki.net + DNS CNAME for www → redirect rule
#    www → apex.

# 5. Smoke-test: open https://mishki.net, submit waitlist, see the row
#    in Supabase → Table Editor → waitlist.

# 6. (Optional) npx astro add sitemap, push, redeploy.
# 7. (Optional) Analytics & Logs → Web Analytics → mishki.net.
```

That's the whole production deployment. Total time: ~5 minutes.
