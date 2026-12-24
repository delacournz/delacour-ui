---
paths:
  - "apps/web/src/lib/privacy*"
  - "apps/web/src/routes/privacy.tsx"
  - "apps/web/src/lib/analytics/**"
  - "packages/cli/src/telemetry/**"
  - "apps/playground/package.json"
  - "apps/web/package.json"
  - "apps/playground/app.config.ts"
---

# `/privacy` is held to the code

The policy's facts are asserted against the code, so a new analytics event, cookie or CLI telemetry
property changes this page too.

`src/routes/privacy.tsx` renders `src/lib/privacy.ts` and writes down nothing itself — the same split
as `/compare/heroui`, for a sharper reason: every sentence in a privacy policy is a claim about code
somewhere else, and that code moves in pull requests about other things. It is the page both store
listings name, and the playground's home screen links to it.

`privacy.test.ts` is what makes the claims checkable rather than merely written down:

- **A disclosure that names a package must name an installed one.** Each `Disclosure` with a
  `source` is checked against that app's `package.json`.
- **An installed package that phones home must be disclosed.** `PHONES_HOME` lists the analytics,
  crash-reporting, attribution and push SDKs a reviewer would expect a policy to name, plus Expo's
  own services; any of them in `apps/playground` or `apps/web` without a matching `source` fails by
  name — `playground:expo-updates`, say.
- **The launch ping's fields are read out of `expo-insights`' Swift**, and **EAS Observe's are read
  out of `expo-observe`'s `OpenTelemetry.swift` and `expo-app-metrics`' `MetricParamsBuilder.swift`**
  — every attribute key and every device or network reading, each mapped to the words the policy
  uses for it. A future version that sends one more field fails by that field's name before a
  binary carrying it reaches a store.
- **The CLI's telemetry is held to the CLI.** The host is read out of `packages/cli/src/telemetry/client.ts`
  (`TELEMETRY_HOST`) and the policy must name it beside "discards your IP address"; every property a
  `command` event can carry comes from `PROPERTY_DISCLOSURE` in `telemetry/properties.ts`, a `Record`
  over the event's keys, and each phrase must appear in the disclosure; each switch the CLI docs page
  documents must be in the policy; the policy links `TELEMETRY_DOCS_URL`'s anchor. Add a property to
  the CLI and this fails by phrase until the policy says so.
- **Google Fonts and the CLI's `raw.githubusercontent.com` are named** because the files that load
  them still do.
- **The analytics are named from the code that loads them.** GA is a script tag, not a package, so
  the `PHONES_HOME` check cannot see it: the test reads `consent.ts` for `googletagmanager.com`,
  `search-dialog.tsx` for the search event and `server.ts` for `agent-fetch`, and holds the policy
  to each. `posthog-js` *is* a package, so `PHONES_HOME` catches it; its host is an env var, so the
  test holds the policy to naming the proxy, `i.delacour.co.nz`, directly.

Change `PRIVACY.updated` with anything a reader would care about. The page links to the file's
history on GitHub, which is the changelog, so there is no second one to keep.

It is a document, so it is drawn quieter than the landing page: no `Reveal`, a title step for each
heading, prose on the reading measure and the disclosure tables across the container. Each table row
is a `<dl>` rather than a `<tr>` — a table whose rows become grids at phone width loses its
semantics in Safari — so every width reads "What: …, Goes to: …, Why: …". Headings carry
`scroll-mt-24` themselves, because the anchor is the `<h2>` and the floating nav would otherwise
cover it.

The data-protection answers in the two store consoles, and the playground's
`ios.privacyManifests`, have to say the same thing; see [Insights](../playground/eas.md#insights).
