---
paths:
  - "apps/web/Dockerfile"
  - ".dockerignore"
  - "apps/web/src/lib/native-app*"
---

# Deployment

`apps/web` is deployed on Railway as a Docker image built from
[`apps/web/Dockerfile`](../../../apps/web/Dockerfile) (repo-root context, trimmed by the root `.dockerignore`).
The service itself — builder, `dockerfilePath`, watch patterns, variables, domains — is declared in
`delacournz/delacour-monorepo`'s `apps/ui/infra/railway.ts`, not here: there is no `railway.json` or
`railpack.json` in this repo, and adding one would fight that config. Any variable the build reads
must be an `ARG` in the Dockerfile, or the build never sees it.

| Branch | Environment | Host |
| --- | --- | --- |
| `develop` | staging — every merge | `ui.staging.delacour.co.nz` |
| `main` | production — every release | `ui.delacour.co.nz` |

`bun run previews` must never run in CI or in a deploy — it drives an iOS simulator and needs a Mac
with Xcode. Its outputs are committed so the site builds on a simulator-less runner.

`apps/web` also serves the deep-link association files — `/.well-known/apple-app-site-association`
and `/.well-known/assetlinks.json` — for both hosts. iOS reads its copy when the app is installed
and caches it, so **the docs deploy has to land before a playground build is installed**, or that
binary intercepts nothing until it is reinstalled.

`apps/playground` ships through EAS instead, from `apps/playground/.eas/workflows` — dev clients on
demand, and a push to `release/playground/x.y.z` running `release:prod`, which takes its version
from the branch name, ships an OTA update when the fingerprint already has a binary, and only
builds and submits when it does not, tagging every binary and update it ships on GitHub. It is a separate
pipeline from the docs site and shares nothing with it; the details, including why none of those
workflows set a `working_directory`, are in
[the EAS rule](../playground/eas.md#working_directory-is-deliberately-absent).
