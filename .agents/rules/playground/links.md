---
paths:
  - "apps/playground/src/app/+native-intent.ts"
  - "apps/playground/src/lib/{deep-link,web-page,open-web-page,privacy-url}*"
  - "apps/playground/app.config.ts"
  - "apps/web/src/lib/native-app*"
---

# Links into and out of the playground

## Deep links

Two URL shapes reach this app, and they are handled in opposite ways.

| Shape | Example | What happens |
| --- | --- | --- |
| Custom scheme | `dlc-ui-playground://preview?component=switch&demo=colours&theme=dark` | Passed through untouched; Expo Router resolves it |
| Universal link | `https://ui.delacour.co.nz/playground/components/tabs/variants` | Rewritten to `/tabs/variants` |

The second is what the **Scan to preview** QR on every documentation page encodes. `app.config.ts`
declares the association — `ios.associatedDomains` and two `autoVerify` Android intent filters — and
`apps/web` serves the two `.well-known` files the operating systems fetch to check the claim.

`src/app/+native-intent.ts` does the rewrite, and does almost nothing itself: it hands the path to
`src/lib/deep-link.ts` along with a predicate answering *does this app have this route?*. The
split is what makes the rewrite testable. The predicate is `isKnownRoute` in the same pure file;
`+native-intent` only feeds it the ids from the generated demo
registry, which imports every demo, which imports React Native — Flow-typed source Bun's transpiler
cannot parse, so a test could never import it. The pure half has no such problem, and
`src/lib/deep-link.test.ts` covers every rule.

**Only `https:` is rewritten.** That is the load-bearing line. The capture pipeline drives
`dlc-ui-playground://preview?…` through this same function on every single capture, and rewriting it
would break `bun run previews` in a way whose first symptom is a wall of identical screenshots.

**The engine galleries are named, not derived.** `isKnownRoute` answers from the demo registry by
prefix, and the engines' demos are keyed `bottom-sheet-engine/…` and `charts/…` while their routes
are `/bottom-sheet/engine` and `/chart/engine` — so no demo id starts with either. `deep-link.ts`
lists both in `ENGINE_ROUTES`. The engine's own docs pages link to `/bottom-sheet/engine`, and
`apps/web/src/lib/components.test.ts` fails when a route the site links to is missing from that
list. A binary whose bundle predates the entry opens home for that link.

A slug with no screen — `provider`, a typo, a truncated scan — opens the home screen. An unmatched
route in a release build is a blank screen and a console warning nobody sees.

### Home is always beneath a deep link

`_layout.tsx` exports `unstable_settings = { anchor: "index" }`. Without it, a link that
cold-starts the app builds a stack holding only the linked screen, so its back button does nothing.
A warm start never showed this because home was already mounted. With the anchor, Expo Router
mounts `index` first and pushes the link on top, so both starts give home → linked screen.

The anchor is home, not the component's own index. A link to `/chart/line` backs out to home rather
than to `/chart`, because the `(components)` folders have no layouts of their own to anchor. The
`dlc-ui-playground://preview?…` capture links are cold starts too, so home mounts beneath `/preview`
on the first capture of a run; it is covered, and it never reaches a frame.

### One intent filter per host

`ui.delacour.co.nz` and `ui.staging.delacour.co.nz` each get their own filter rather than sharing
one with two `data` entries. Android verifies a filter as a unit: a staging domain that failed to
serve `/.well-known/assetlinks.json` would take production's verification down with it.

### Deploy the site before you install the build

iOS fetches `apple-app-site-association` when the app is installed, through Apple's CDN, and caches
the result. Install a build before the file is live and you have a binary that intercepts nothing
until it is reinstalled — with no error anywhere to say why.

Note too that adding these entitlements **changes the fingerprint**, so this is a real build on both
platforms rather than an OTA. See [Fingerprints are the whole economy](eas.md#fingerprints-are-the-whole-economy).

## Web pages

**Every link that opens a web page opens it inside the app**, through `openWebPage` in
`src/lib/open-web-page.ts`. There are two today — **Privacy policy** on the home screen and
**Generate CSS** in `/theme`'s footer — and a third goes through the same function rather than
calling `Linking.openURL` or `expo-web-browser` itself.

`expo-web-browser`'s `openBrowserAsync` presents `SFSafariViewController` on iOS and a Custom Tab on
Android. `src/lib/web-page.ts` is the pure half, covered by `web-page.test.ts`, and holds the two
rules that are not obvious:

- **The system browser is the fallback, not the alternative.** The in-app call rejects on an Android
  image with no Custom Tabs provider and on any scheme that is not `http(s)`; the URL then goes to
  `Linking.openURL`, and only when that rejects too does an alert put the URL on screen.
- **One page at a time.** iOS resolves the call only when the sheet is dismissed and rejects a second
  presentation while one is up, so an unguarded double tap opened the page in the app *and* fell
  through to Safari behind it. A press made while a page is opening is dropped.

**A universal link to this app's own hosts does not bounce back into the app.** Neither
`SFSafariViewController` nor a Custom Tab hands its initial load to an app link, so
`ui.delacour.co.nz/…` renders as a page; only `/playground/components/*` is claimed in any case.

No config plugin is listed for it: the plugin only sets Android's `experimentalLauncherActivity`,
which nothing here uses. **Adding the module moved the fingerprint**, so the first release push after
it builds and submits rather than shipping an OTA update, and a clone needs a `prebuild` and a native
rebuild. An older dev client does not degrade to the fallback: `expo-web-browser` calls
`requireNativeModule` at import, so a binary built before it red-screens on the home screen.
