---
paths:
  - "apps/web/src/server/**"
  - "apps/web/src/start.ts"
  - "apps/web/vite.config.ts"
  - "apps/web/Dockerfile"
  - "apps/web/src/lib/{compress,crawler-block,cache-rules,security-headers,rate-limit,preset-rate-limit,robots}*"
  - "apps/web/src/routes/{llms,robots,skills}*"
  - "apps/web/src/routes/skills/**"
  - "apps/web/src/routes/docs/*md.ts"
---

# The server: handlers, middleware and tracing

## Tracing

Production exports OpenTelemetry traces to Railway through `@delacournz/otel-start`, the shared
package family from `delacournz/delacour-monorepo` (`packages/otel*`). Its `AGENTS.md` is the
reference; warden's docs site consumes it the same way.

| Piece | Where |
| --- | --- |
| SDK boot, before the bundle loads | `@delacournz/otel-start/preload`, `bun --preload`ed by the `start` script |
| The middleware | `src/server/otel.ts`, registered in `vite.config.ts`'s Nitro `handlers` |
| The SERVER span + `http.server.*` metrics | `withServerSpan`, adapted in `src/server/trace.ts` |

- **Installing it needs `NPM_TOKEN`.** The scope is on GitHub Packages, routed by `bunfig.toml`.
  In GitHub Actions it is the job's own token (`packages: read`, on the install step only), which
  works because each `@delacournz/*` package grants this repository read access under **Manage
  Actions access** — a new package needs that grant before CI can install it. Everywhere else it is a
  classic PAT with only `read:packages`, owned by a machine user: Railway has it on `ui-web`; EAS has
  it as a secret env var, because the playground's build installs the whole workspace from the same
  lockfile; locally, export it.
- **The root `overrides` pins `@delacournz/otel` to `0.1.0`.** The published
  `@delacournz/otel-start@0.1.0` depends on `@delacournz/otel@0.0.0`: the monorepo's `bun publish`
  rewrote `workspace:*` from a `bun.lock` that still listed the workspaces at `0.0.0`, and that
  version was never published. Drop the override once a fixed `otel-start` is out, and bump it in
  step with `otel-start` until then.
- **The span is a Nitro middleware**, not TanStack Start's server entry as in the monorepo, so it
  wraps all of `src/start.ts` and the static handler too. `withServerSpan` wants a `fetch`-shaped
  handler; `traceRequest` hands it a stand-in `Response` carrying `event.res.status` when `next()`
  resolves to a plain body, and returns the original body.
- **Nothing is hardcoded.** The core boots only when a sink is configured — Railway's injected
  `OTEL_EXPORTER_OTLP_ENDPOINT`, or `DASH0_OTLP_ENDPOINT` — and never under `NODE_ENV=test`, a
  `build` lifecycle or the vite CLI, so dev, CI and `bun test` are untouched. With Railway alone
  there is no metric reader or log exporter, so nothing reaches its traces-only receiver.
- **The start command must run where `@delacournz/otel-start` resolves.** `--preload` resolves the
  package specifier from the cwd. The Docker image runs the `start` command from `/app`, beside a
  vendored, self-contained bundle of the package in `/app/node_modules` (see `Dockerfile`); locally,
  run it from `apps/web`.

## The skill is served, not copied

`src/routes/skills/$.ts` serves `@delacour/skills` at `/skills/<name>/<file>` as `text/markdown`.
`delacour skills` writes the same bytes into a project; both read the one package, so neither can be
the stale one. Its `AGENTS.md` is where the reasoning lives.

A route handler rather than files in `public/`, for the reason the `.well-known` pair are — Nitro
types a static response from its extension, and an agent should get `text/markdown` rather than the
`text/plain` a `.md` file is served as. It is a **dynamic** route with a dotted last segment, so it
404s under `bun run dev` — see [The `.md` routes 404 in
dev](#the-md-routes-404-in-dev). Verify it against a production build. Link to it with a plain `<a>`; `isFileHref` already makes
MDX do that (see [A link to `/llms.txt` has to be a plain anchor](#a-link-to-llmstxt-has-to-be-a-plain-anchor)).

**It returns a plain `404` `Response`, not `notFound()`.** Thrown from a server handler on a route
with no component, `notFound()` came back as **`200`** carrying `{"isNotFound":true}` — a body no
client reads as an error.

**SEO and GEO follow TanStack Start's two guides** (`guide/seo`, `guide/geo`): `head()` title,
description, `og:*`, canonical and JSON-LD on every route; an `Organization` on the root; a dynamic
sitemap and robots; `/llms.txt` opening with the convention's H1 and `>` summary (`LLMS_PREAMBLE`)
before Fumadocs' index; and `/api/components`. Two items there are deliberately not done:
prerendering (see [Prerendering is off](../../../apps/web/AGENTS.md#prerendering-is-off)). `FAQPage` is in — see [The landing FAQ](marketing-pages.md#the-landing-faq-is-its-own-json-ld).

`robots[.]txt.ts` names `/llms.txt` somewhere a crawler already looks, and carries a `Sitemap:` line
for `/sitemap.xml` (`routes/sitemap[.]xml.ts`). The sitemap is built per request from
`source.getPages()` plus `MARKETING_PATHS` in `src/lib/sitemap.ts` — the same source `/llms.txt`
reads, so it is not the hand-written transcription this site keeps deleting. `sitemapXml` throws on
a path with a query: a `/theme?preset=` URL in it would invite the crawl [theme-page.md](theme-page.md) describes.

It disallows `/theme?` for everyone and all of `/theme` for Meta's crawlers, for the same reason.

## The `.md` routes 404 in dev

`/docs/native/components/button.md` returns Nitro's *"Cannot GET"* under `bun run dev` and works
correctly under `bun run build && bun run start`. Vite's dev middleware claims any URL whose last
segment contains a dot before Start's router sees it — this affects every dotted path served by a
**dynamic** route. `/skills/$` is the other one: `/skills/delacour-ui/SKILL.md` 404s in dev for the
same reason and serves correctly in production. `/llms.txt` and `/robots.txt` are unaffected
because their route paths are fully literal.

Do not "fix" this. It is not a code bug, and the same is true of the `Accept: text/markdown`
negotiation in `src/start.ts`, which redirects to a `.md` URL. Verify both against a production
build.

## A link to `/llms.txt` has to be a plain anchor

`/llms.txt`, `/llms-full.txt` and the `.md` twins are route handlers with no component, and the
generator still writes their paths into `routeTree.gen.ts`. Fumadocs' MDX `a` hands every internal
href to the client router, which matches one of those paths, finds nothing to render and falls
through to `defaultNotFoundComponent` — the link shows the 404 page while the same URL typed into
the address bar serves correctly.

`src/components/mdx.tsx` therefore overrides `a` with an `Anchor` that emits a plain `<a>` whenever
`isFileHref` (`src/lib/shared.ts`) matches: an internal href whose last segment carries an
extension, which no docs URL does. Everything else keeps fumadocs' `Link` and its SPA navigation.
A new file route served only by a handler needs no further work; a link to one that *has* no
extension would.

## Nothing is compressed unless this app does it

Nitro's Bun preset writes responses raw, and Railway's edge forwards anything that already carries
`Content-Encoding` as-is (it only compresses responses that arrive uncompressed, caching each
encoding as its own entry). So `vite.config.ts` sets `compressPublicAssets` (static files are served
from `.br`/`.gz` siblings written at build) and `src/start.ts` runs `compressResponse` from
`src/lib/compress.ts` just inside the crawler block (rendered pages, compressed as they stream):
Brotli (`node:zlib`, quality 4, flushed per chunk, works under Bun) when `Accept-Encoding` allows
it by q-value, else gzip, else identity. HEAD is deliberately left uncompressed, so measure with
GET. A new binary content type needs nothing; a new text type the regex there does not match goes
out uncompressed.
`/previews/**` gets a one-day `Cache-Control` from `routeRules` — it is not content-hashed, so it
cannot be `immutable` the way `/assets` is.

## Crawler block, and why the edge is the real fix

`src/lib/crawler-block.ts` holds one typed constant, `BLOCKED_CRAWLERS` — Meta's `57.141.0.0/16`
and `2a03:2880::/32`, Alibaba Cloud's `47.79.192.0/19`, and the `meta-externalagent` /
`meta-externalfetcher` / `meta-webindexer` / `facebookexternalhit` / `FacebookBot` user agents —
and `src/start.ts` runs it straight after the security-headers middleware: a match gets a bare `403`
with `Cache-Control: no-store` (so the edge never caches it under the path's key), everything but
`/robots.txt`. `inCidr` takes IPv4 and IPv6; an address never matches a block of the other family.
The client IP is Railway's `X-Real-IP` (set by the edge, documented in Public
Networking specs); `X-Forwarded-For` is never read because a client can prepend to it.

**This only sees requests that reach the process.** Railway's CDN (`--html-caching force`, and the
pages already send `s-maxage`) answers a cached URL at the edge: a `x-cache: HIT` never touches
the app, so this middleware cannot stop a crawler from being served `/theme` from cache. Query
strings are part of the cache key, so `/theme?x=…` always misses and does reach it. The complete
fix is a Railway **edge rule**, evaluated before the cache, and the production service `ui-web`
carries four (service Settings > Edge > Edge Rules, or `updateServiceEdgeRules` on the GraphQL
API): allow `/robots.txt`; block Client IP in `47.79.192.0/19`; block Client IP in `57.141.0.0/16`;
block Header `user-agent` contains any of the five Meta agent names. Edge rules match IPv4 only,
which is why the IPv6 range lives here and not there, and why the user-agent rule exists: Meta's
IPv6 fleet names itself. Keep the constant and the rules in step — a range added to one goes in
the other.

**A crawler with no name gets a rate limit instead.** `src/lib/preset-rate-limit.ts` charges
every `/theme?preset=` load against two budgets from `@delacournz/rate-limit` — the monorepo's
shared limiter package, `packages/rate-limit` in `delacournz/delacour-monorepo` — and refuses with
an uncacheable `429` + `RateLimit-*` + `Retry-After` from the same middleware, just after the block
list. Readers never get near it: the builder's links go to a route with no loader, so clicking
through it never reaches the server, and only a first load, a paste or a reload does. It exists
for the headless fleet that started on 2026-10-16 (Asia/Shanghai timezone, a browser user agent,
outside Meta's range, ignoring `Disallow: /theme?`), which loaded 10–30k fresh `?preset=` URLs an
hour, each one a CDN miss and a full render. It also showed up as ~520k PostHog pageviews, which
PostHog bot rules now filter.

| Budget | Key | Ceiling | Why |
| --- | --- | --- | --- |
| `perAddress` | `preset:<ip>` | 30 in 10 min | far past a reader, far below a crawl |
| `total` | `preset:total` | 600 in 10 min | the one a fleet cannot rotate past |

The per-address count is no defence against a fleet: on 2026-10-25 one rotated 400+ Alibaba Cloud
addresses, each under thirty loads, rendered `?preset=` pages at ~37 a second, and had the service
down for twenty hours (the process stopped answering, Railway's healthcheck killed it, and
`ON_FAILURE` gave up after ten restarts). Six hundred `?preset=` renders in ten minutes — one a
second, more than readers load in a day — is now the most any number of addresses can extract from
the process in a window; past it, every `?preset=` load is a `429` until the window turns, and the
bare `/theme` is untouched. Once a fleet's range shows up in `railway logs --http`, it belongs in
`BLOCKED_CRAWLERS` and an edge rule as well.

**The counters live in Redis, not the process.** `src/lib/rate-limit.ts` builds the site's one
limiter: over the `rate-limit-redis` service on Railway when `RATE_LIMIT_REDIS_URL` is set (the
monorepo's `apps/ui/infra/railway.ts` provisions it and wires the variable onto `ui-web` in both
environments — it is **not** the jobs Redis, which runs `noeviction` for BullMQ), and over this
process's memory otherwise (dev, tests, a build). Every key is prefixed `ui-web`, so another
product on the same instance never shares a window. While Redis is unreachable the package counts
in-process and logs `degraded` once, then `recovered` once — a Redis outage is today's posture, not
no limiting and not a 500. The address is `clientAddress`'s: Railway's `X-Real-IP` is the hop, and
when that hop is a Cloudflare address (Cloudflare fronts the host) `CF-Connecting-IP` is the client
behind it — from any other hop that header is ignored, since a client that reaches the origin
directly can write it. `X-Forwarded-For` is never read. A request with no address is not counted,
which is what keeps local dev and the test suite out of it.

Three things about the client are deliberate. ioredis, not Bun's `RedisClient`, because the latter
cannot reach `*.railway.internal`. The package's `RATE_LIMIT_REDIS_OPTIONS` (`family: 0` for
Railway's IPv6-only private DNS, `enableOfflineQueue: false`, a 500 ms command timeout) so a dead
Redis fails into the fallback in milliseconds rather than queueing requests behind a reconnect.
And `connect()` is started when the limiter is built, because with no offline queue a hit sent
before the socket is up fails too — a `degraded` / `recovered` pair on the first request for
nothing. The `error` listener is required: under Bun an unhandled ioredis `error` event ends the
process. The package installs from GitHub Packages the way `@delacournz/otel-start` does — see
[Tracing](#tracing) for `NPM_TOKEN`.
