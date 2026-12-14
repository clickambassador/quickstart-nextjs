# Click Ambassador quickstart: Next.js

[![CI](https://github.com/clickambassador/quickstart-nextjs/actions/workflows/ci.yml/badge.svg)](https://github.com/clickambassador/quickstart-nextjs/actions/workflows/ci.yml)

[Click Ambassador](https://clickambassador.com) is a creator-distribution marketplace: businesses run clipping campaigns
(paid per verified view) and ambassador campaigns (paid per referral outcome); creators join, publish, earn and get
paid. This is a minimal Next.js App Router app a business can deploy: one page that lists your campaigns and the
creators waiting for your answer, and a server action that approves one. Every call is made on the server with
[`@clickambassador/sdk`](https://www.npmjs.com/package/@clickambassador/sdk); **the token never reaches the browser.**

| File | What it does |
| --- | --- |
| [`app/page.tsx`](app/page.tsx) | A server component: reads campaigns and applicants on each request and renders them. |
| [`app/actions.ts`](app/actions.ts) | The `approve` server action: checks the caller, validates the input, calls the API, shows the result. |
| [`lib/dashboard.ts`](lib/dashboard.ts) | The two SDK calls behind them, as plain functions (what the tests run). |
| [`lib/client.ts`](lib/client.ts) | The SDK client, marked `server-only`: importing it into browser code fails the build. |
| [`proxy.ts`](proxy.ts), [`lib/auth.ts`](lib/auth.ts) | A password in front of everything (HTTP Basic auth). |

## What you need

- Node 20.9 or later.
- An organization token (`ca_org_...`) with the scopes `campaigns:read` and `participations:write`, and **without**
  `money:write`. Create it at <https://clickambassador.com/developers>. This app is for the business side; a creator
  token gets a `forbidden` notice on the page.
- A password of your choice for the deployed app (`DASHBOARD_PASSWORD`).
- Nothing for `npm test`, or to look at the app against the mock API (below).

## Install and run

```sh
git clone https://github.com/clickambassador/quickstart-nextjs && cd quickstart-nextjs
npm install
cp .env.example .env.local      # put your token in it
npm run dev                     # http://localhost:3000
```

Without a token, see it work against the mock API built from the OpenAPI document:

```sh
npm run mock &                  # http://127.0.0.1:4010
CLICKAMBASSADOR_BASE_URL=http://127.0.0.1:4010 CLICKAMBASSADOR_API_KEY=ca_org_mock npm run dev
```

In your own Next.js app the only dependency is `npm install @clickambassador/sdk`.

## 60 seconds as a business

Read on the server, in a server component:

```tsx
// app/page.tsx
import { ClickAmbassador } from "@clickambassador/sdk";

export const dynamic = "force-dynamic";

export default async function Page() {
  const ca = new ClickAmbassador(); // CLICKAMBASSADOR_API_KEY, on the server only
  const { data: campaigns } = await ca.campaigns.list({ limit: 50 });
  const waiting = await ca.participations.list({ campaignId: campaigns[0].id, status: "applied" }).all();
  return <ul>{waiting.map(({ participation, creator }) => <li key={participation.id}>{creator.displayName}</li>)}</ul>;
}
```

Change something in a server action:

```ts
// app/actions.ts
"use server";
export async function approve(formData: FormData) {
  // 1. check who is calling  2. validate the input  3. call the API
  await new ClickAmbassador().participations.approve({ id: String(formData.get("participationId")) });
  revalidatePath("/");
}
```

A creator is waiting for you in one of two states: `applied` (the campaign takes applications) or `pending_approval`
(a public campaign that requires approval). The list filters by one status, so the app asks for both.

## 60 seconds as a creator

This app is the business side. The creator side works the same way with a personal creator token (`ca_cre_...`) and
the creator operations, for example in a server component:

```tsx
const ca = new ClickAmbassador();
const { data: found } = await ca.marketplace.campaigns.search({ type: "clipping", sort: "highest_cpm" });
const { data: balance } = await ca.creator.balance.get();
```

and in a server action `await ca.creator.campaigns.join({ id }, { dryRun: true })`. For a complete creator flow see
[quickstart-node](https://github.com/clickambassador/quickstart-node). Do not put a creator's personal token into an
app other people can open.

## Deploy

Any host that runs Next.js works. Set two environment variables there, both server-side (no `NEXT_PUBLIC_` prefix):

| Variable | Value |
| --- | --- |
| `CLICKAMBASSADOR_API_KEY` | The organization token. |
| `DASHBOARD_PASSWORD` | The password the browser asks for (any username). |

**Whoever can open this app acts with your organization token.** So:

- In production the app answers 503 until `DASHBOARD_PASSWORD` is set. On localhost it is open.
- The password is checked in [`proxy.ts`](proxy.ts) for every request, and again inside the server action, because a
  server action is a public HTTP endpoint whatever the page renders.
- HTTP Basic auth is the smallest gate that works, good for a team tool behind HTTPS. For anything more, replace
  [`lib/auth.ts`](lib/auth.ts) with your own sign-in and keep both checks.
- Give the token only `campaigns:read` and `participations:write`. Then the worst this app can do is approve an
  applicant; it cannot fund, pay or delete anything.

## Errors in code

The SDK throws one typed error per API error code. The page turns a failed read into a notice; the action sends the
code and message back to the page:

```ts
import { ClickAmbassadorError } from "@clickambassador/sdk";

try {
  await ca.participations.approve({ id });
} catch (err) {
  if (err instanceof ClickAmbassadorError) console.log(err.status, err.code, err.message, err.requestId);
  else throw err;
}
```

## What is tested, and what is not

CI runs on every push with no token: it lints, type-checks, builds the app and runs the page's reads and the action's call against a mock API built from the
OpenAPI document ([`mock/server.mjs`](mock/server.mjs)), checking the requests each step sends (the operation, the
`dry_run` flag, the Idempotency-Key, that nothing moving money is called). Reads that need no token run against the live
API. The page and the Approve button were also clicked through once in a browser against the mock. The password gate is
unit-tested, and CI checks the built app answers 503 without a password, 401 without the right one and the page with it.
**No authenticated call has been run against production**: the code is written from the SDK's types and the API
document, so your first run with a real token is the real end-to-end check. If something does not match, please open
an issue.

## How the API behaves

- **Auth.** A Bearer token in `CLICKAMBASSADOR_API_KEY`. An organization token (`ca_org_...`) acts as one member inside
  one organization and reaches the business operations; a personal creator token (`ca_cre_...`) acts as one creator.
  Create one at <https://clickambassador.com/developers>, or with `ca login` (device login, nothing to paste). Each
  operation needs a scope; give a token only the scopes the job needs. `CLICKAMBASSADOR_BASE_URL` points the client
  somewhere else (the mock in this repo, for one).
- **Errors.** `{ "error": { "code", "message", "details"? } }` with the codes `unauthorized` (401), `forbidden` (403),
  `not_found` (404), `conflict` (409), `invalid` (422, with a `details` entry per field), `rate_limited` (429),
  `unsupported` (501) and `internal` (5xx). The SDKs raise one typed error per code.
- **Pagination.** Lists answer `{ data, pagination }`. The SDK helpers walk every page; the CLI does with `--all`.
- **Idempotency.** Every mutating call carries an `Idempotency-Key` (the SDKs, the CLI and the MCP server generate one
  unless you pass yours). The first answer is replayed for 24 hours; the same key with a different request is a 409.
  Only reads and calls with a key are retried automatically.
- **Dry run.** Most business operations that change something take `dry_run` (`campaigns.create`, `campaigns.update`,
  `campaigns.publish`, `campaigns.fund`, `orders.place`, ...), and four creator ones: `creator.campaigns.join`,
  `creator.invitations.accept`, `creator.publications.submit`, `creator.payouts.request`.
  A dry run validates and answers as the real call would (HTTP 200, `X-Dry-Run: true`) and changes nothing.
- **Money safety.** Money is integer cents next to a currency, never a float. Operations that move money also need the
  `money:write` scope, which no token has unless you ask for it, and count against the token's optional daily spending
  cap. Nothing in this repository moves money unless you pass a flag that says so.
- **Rate limit.** 600 requests a minute per token, with `RateLimit-*` headers and a 429 with `Retry-After`.

## Versioning

This quickstart follows semver and is at 0.1.0. It was written against version 1.0.0 of the API document (206
operations); the snapshot is in [`openapi/openapi.json`](openapi/openapi.json), and a daily workflow opens a pull
request when the live document changes. Releases carry a source archive with a build-provenance attestation:

```sh
gh attestation verify quickstart-nextjs-0.1.0.tar.gz --repo clickambassador/quickstart-nextjs
```

## Links

- Developer docs: <https://clickambassador.com/developers> · API reference: <https://clickambassador.com/developers/api>
- OpenAPI document: <https://clickambassador.com/api/v1/openapi.json> · for agents: <https://clickambassador.com/llms.txt>
- SDKs, CLI and MCP server: <https://github.com/clickambassador>
- Security reports: security@clickambassador.com ([SECURITY.md](SECURITY.md)) · License: [MIT](LICENSE)
