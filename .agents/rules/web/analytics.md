---
paths:
  - "apps/web/src/lib/analytics/**"
  - "apps/web/src/components/{consent-banner,search-dialog}.tsx"
  - "apps/web/src/routes/__root.tsx"
  - "apps/web/Dockerfile"
---

# Analytics

Two providers, PostHog and Google Analytics, each optional and off unless its env vars are set at
**build** time — they are `VITE_*`, so Vite inlines them into the client and server bundles alike.
Dev and CI set none and render no analytics at all. (Umami was removed; PostHog replaced it.)

Railway builds `apps/web/Dockerfile`, which sees a service variable only when it is an `ARG` —
so every `VITE_*` below is declared there, and a new one needs its `ARG` too or it inlines as
`undefined`. `turbo build` runs under turbo 2's strict env mode, which strips every variable a task
does not list, so `turbo.jsonc` also lists `VITE_*` on `build`. `config.test.ts` holds `turbo.jsonc`
to it.

| Var | Production | Staging | Turns on |
| --- | --- | --- | --- |
| `VITE_POSTHOG_TOKEN` | the shared prod `phc_…` | the shared staging `phc_…` | PostHog, with the host below |
| `VITE_POSTHOG_HOST` | `https://i.delacour.co.nz` | `https://i.delacour.co.nz` | — |
| `VITE_GA_ID` | `G-2REDJ2XPJZ` | unset | GA4, loaded as `gtag.js` behind the consent banner |

Railway injects the PostHog token and host; the token comes from Railway shared variables, so it is
the same project as every other Delacour site. Events are told apart by the `site: "ui"` property
(`SUPER_PROPERTIES` in `posthog.ts`, registered right after `init`; server events add
`surface: "server"`, the browser's is `"web"`). Filter on `site` in PostHog.

None is a secret — each ends up in the page's JavaScript or HTML — but the tokens live in Railway,
not here. `src/lib/analytics/config.ts` validates each and returns `off` for anything malformed
rather than throwing: a token must match `/^phc_[A-Za-z0-9]+$/` (a `phx_` personal key, which *is*
a secret, is refused), the host must be an https origin, and the GA id is interpolated into an
inline script, so its check is a security check as well as a convenience.

| Piece | Where |
| --- | --- |
| Env → `{ ga, posthog }`, the counted hosts | `src/lib/analytics/config.ts` |
| The event union, link classifier | `src/lib/analytics/events.ts` |
| `track()`, the delegated click listener | `src/lib/analytics/track.ts` |
| PostHog init options, lazy load, consent replay | `src/lib/analytics/posthog.ts`, started from `RootComponent` |
| Consent Mode bootstrap, `gtag.js` loader, stored choice | `src/lib/analytics/consent.ts` |
| Server `agent-fetch` events | `src/lib/analytics/server.ts`, called from `analyticsMiddleware` in `src/start.ts` |
| The GA tag | `AnalyticsTags` in `src/routes/__root.tsx` |
| The banner | `src/components/consent-banner.tsx`; reopened by the footer's Cookie settings |
| Search queries | `src/components/search-dialog.tsx` |

What is load-bearing:

- **One banner, one stored answer, two providers.** `CONSENT_KEY` in `localStorage` is the answer;
  `writeConsent` passes it to both. PostHog keeps its own copy too, and `consentReplay` brings that
  into line on load whenever the two disagree — only then, because `opt_in_capturing` sends an
  `$opt_in` event.
- **PostHog is cookieless until Accept.** `cookieless_mode: "on_reject"` *alone* captures nothing
  while the banner is unanswered (read `ConsentManager.isOptedOut` in posthog-js: pending counts as
  opted out). `opt_out_capturing_by_default: true` makes an unanswered visitor count as rejected, and
  a rejected one is captured cookieless — nothing in cookies or storage, users counted by PostHog's
  daily-salted server hash. Accept calls `opt_in_capturing()` and PostHog writes its `ph_*` cookie
  and local storage; Decline calls `opt_out_capturing()`, which deletes them and goes back to
  cookieless. That is what the banner means by "Visits are counted without cookies either way".
  **The PostHog project must have "Cookieless server hash mode" on** (Project settings → Web
  analytics), or every cookieless event is dropped at ingestion.
- **Everything the policy does not describe is off in code.** Autocapture, rage and dead clicks,
  heatmaps, exceptions, web vitals, session replay and surveys are all off in `posthogOptions`, and
  `advanced_disable_flags` plus `disable_external_dependency_loading` stop the SDK fetching remote
  config or extra scripts — so a switch flipped in the PostHog UI cannot reach a visitor without a
  code change and a policy change. `track()` is the only way a click reaches PostHog, so nothing is
  counted twice. Page views are `capture_pageview: "history_change"`, which follows the router.
- **An automated browser is never counted.** `startPosthog` returns early when
  `navigator.webdriver` is true (`isAutomatedBrowser`). WebDriver, Playwright and Puppeteer set it,
  and the SDK's own bot list reads only the user agent, which a scraper fakes. A fleet that hides the
  flag gets through anyway, so the PostHog project also carries custom bot rules for the
  `/theme?preset=` crawler, and its *Filter out internal and test users* default drops anything
  classified as a bot. The rules are documented in the monorepo's `packages/analytics/AGENTS.md`.
- **PostHog goes through the managed reverse proxy, `i.delacour.co.nz`.** It is a CNAME to PostHog,
  set up in PostHog's UI and added in Cloudflare as **DNS-only** (grey cloud), as PostHog's
  managed-proxy setup requires. One proxy serves both projects; the token picks
  the project. `ui_host` is fixed at `https://us.posthog.com` for the toolbar's links. Nothing in the
  browser talks to `*.posthog.com`.
- **The SDK is lazy.** `startPosthog` imports `posthog-js` only when PostHog is on *and* the page is
  on a counted host (`isCountedHost`: production and staging), so a build without the vars, or a
  production build on `localhost`, never requests it.
- **Agents are counted on the server.** `/llms.txt`, `/llms-full.txt`, every `.md` twin and every
  `/skills/*` file are read by programs that run no JavaScript. `analyticsMiddleware` posts one
  `agent-fetch` event per read to `${host}/i/v0/e/`, fire-and-forget, never awaited. The caller's user
  agent rides in the `agent` property and the `distinct_id` (`agent:<ua>`), not the header, which is
  `SERVER_USER_AGENT` — `server.test.ts` holds it to passing `isbot`. No IP is forwarded, and
  `$geoip_disable` stops PostHog locating the server's own. Same counted-host rule as the browser.
- **GA runs in Consent Mode's *basic* mode: `gtag.js` is not requested until Accept.** `gaBootstrap`
  queues the all-denied defaults and `config`, and calls `loadGa()` only inside the stored-grant
  branch; the banner's Accept calls it otherwise. Before that Google receives nothing — not even
  the cookieless pings *advanced* mode sends — which is what the privacy policy promises and what
  `consent.test.ts` pins. Only `analytics_storage` is ever granted; the site has no adverts.
  GTM was the first plan and was dropped: it would only ever have carried this one tag.
- **`track()` sends every event to both.** GA through `gtag('event')`, which only queues before
  consent; PostHog through `capture`, cookieless or not.
- **One delegated click listener, not a DOM scan.** Tagging links on `DOMContentLoaded` misses
  everything an SPA renders after its first navigation. The listener on `document` sees every
  outbound link, every download (by `isFileHref`'s rule) and every Fumadocs code-block copy (found
  by its `aria-label`, which is why a translated UI would break it).
- **Search is Fumadocs' dialog rebuilt from its own parts.** The default dialog keeps the query in
  internal state, and passing `onSearchChange` replaces its setter rather than observing it. One
  `search` event per query the reader settles on (800 ms), carrying the text and the page count —
  the privacy policy says so, and its test reads this file.

Verify against a production build with the vars set. With them unset,
`curl -s localhost:3000 | grep -c gtag` must print `0` and no page may request the `posthog-js`
chunk. PostHog drops everything from an automated browser (`navigator.webdriver`), so check its
requests by hand, in a real browser, on staging: they go to `i.delacour.co.nz` and nothing to
`*.posthog.com`.
