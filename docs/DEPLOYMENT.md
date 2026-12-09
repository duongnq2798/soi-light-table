# Deployment

Four static sites on Cloudflare Pages, one project and one origin each.

| Site folder | Pages project | Origin |
| --- | --- | --- |
| `dist/prod/soi` | `soi-light-table` | https://soi-light-table.pages.dev |
| `dist/prod/desk-vn` | `sending-rules-vn` | https://sending-rules-vn.pages.dev |
| `dist/prod/desk-jp` | `receiving-rules-jp` | https://receiving-rules-jp.pages.dev |
| `dist/prod/agency` | `ben-moi-manpower-demo` | https://ben-moi-manpower-demo.pages.dev |

The sites must stay live at least until **18 January 2027, 17:00 Pacific Time** (the end
of judging plus the week the organizers asked for). Do not delete the projects before then.

## Deploy

Requirements: Node.js 22+, and `wrangler` logged in to the Cloudflare account.

```shell
node --test "tests/*.test.mjs"
node tools/build.mjs prod --check
npx wrangler pages deploy dist/prod/soi     --project-name soi-light-table       --branch main
npx wrangler pages deploy dist/prod/desk-vn --project-name sending-rules-vn      --branch main
npx wrangler pages deploy dist/prod/desk-jp --project-name receiving-rules-jp    --branch main
npx wrangler pages deploy dist/prod/agency  --project-name ben-moi-manpower-demo --branch main
```

Add `--commit-dirty=true` to silence the warning about uncommitted changes.

The projects were created once with:

```shell
npx wrangler pages project create <name> --production-branch main --force
```

`--force` was needed only at creation: this wrangler version otherwise tries the newer
Workers-based Pages and fails for a folder of static files.

## Verify after a deploy

```shell
curl -sI -H "Origin: https://example.org" https://soi-light-table.pages.dev/agent-manifest.json
node vendor/agentify-website/scripts/check_partner.mjs https://soi-light-table.pages.dev/soi
node vendor/agentify-website/scripts/check_partner.mjs https://sending-rules-vn.pages.dev/sending_rules_vn --origin https://soi-light-table.pages.dev
node vendor/agentify-website/scripts/check_partner.mjs https://receiving-rules-jp.pages.dev/receiving_rules_jp --origin https://soi-light-table.pages.dev
node vendor/agentify-website/scripts/check_partner.mjs https://ben-moi-manpower-demo.pages.dev/ben_moi_manpower --origin https://soi-light-table.pages.dev
```

Then open the site in a visible browser tab, hold the lamp and approve the three cards.
The first run after a deploy is slow while the CDN caches fill.

## Headers

Each site has a `_headers` file, which Cloudflare Pages applies.

| Path | Header | Why |
| --- | --- | --- |
| `/agent-manifest.json`, `/<network>.network.json`, `/links.json`, `/agent-mcp.json`, `/.well-known/nsdeploy*.json` | `Access-Control-Allow-Origin: *` | Other sites' browsers must read the public agent files |
| `/rules.json` (desks) | `Access-Control-Allow-Origin: *` | Callers verify rule ids against the published file |
| `/runtime/sandbox-worker.js` | A locked-down Content-Security-Policy | Required by the runtime |
| `/` and `/index.html` (Soi only) | Content-Security-Policy, `X-Content-Type-Options`, `Referrer-Policy` | The page that can hold a key loads no third-party script |
| `/runtime/*`, `/fonts/*`, and on desks and the agency `/js/*`, `/bridge/*`, `/site-actions.js` | `Cache-Control` | Fewer round trips when a caller loads the bridge |

Nothing blocks framing of `/bridge/`: callers load `bridge/action-bridge.html` in a hidden frame.

Cloudflare redirects `/bridge/action-bridge.html` to `/bridge/action-bridge`. The runtime
follows the redirect; `check_partner.mjs` reports it as a warning.

## Origins

`deploy/origins.json` holds one block per deployment:

```json
{
  "prod": {
    "SOI_ORIGIN": "https://soi-light-table.pages.dev",
    "SENDING_ORIGIN": "https://sending-rules-vn.pages.dev",
    "RECEIVING_ORIGIN": "https://receiving-rules-jp.pages.dev",
    "AGENCY_ORIGIN": "https://ben-moi-manpower-demo.pages.dev",
    "LOCAL_PEERS": ""
  }
}
```

`tools/build.mjs` writes these into Soi's network (`tools`, `link_labels`), its manifest
(`allowed_peers`, `llm_router.base_url`), `js/config.js` and the CSP. To move a site or
add a deployment, add a block and run `node tools/build.mjs <name> --check`.
`LOCAL_PEERS` is `http:` for local builds only, so the CSP allows the loopback desks.

To move to another host, keep the same headers. On hosts without a `_headers` file, set
them in that host's own way.

## Local

```shell
node tools/build.mjs local
node tools/serve.mjs
```

Soi: http://127.0.0.1:8080/. Desks: http://localhost:8081/ and http://[::1]:8083/.
Agency: http://127.0.0.1:8084/. The local server applies the same `_headers` files.
The official build accepts plain http only for `localhost`, `127.0.0.1` and `[::1]`.

## Updating the runtime

`vendor/agentify-website` is the organizers' `skills/agentify-website` folder, unchanged,
at the commit in `UPSTREAM_COMMIT`. To take a newer one, export it from git rather than
copying a Windows checkout, which may have CRLF line endings:

```shell
git -C _reference/agentic-web fetch origin
git -C _reference/agentic-web -c core.autocrlf=false archive origin/main skills/agentify-website LICENSE | tar -x -C <empty folder>
```

Replace every file in `vendor/agentify-website` with the exported folder, copy `LICENSE`
to `LICENSE-agentic-web`, write the commit id to `UPSTREAM_COMMIT`, then check with
`diff -rq <empty folder>/skills/agentify-website vendor/agentify-website` (only those two
files may differ), run the tests, build, play the scripted run once, and deploy.

## Source repository

Public at https://github.com/duongnq2798/soi-light-table.
