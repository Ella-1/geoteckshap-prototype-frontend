# Geotekshap app

The app engineers use, on a laptop in the office and on a phone on site: start a project, upload the lab’s results or snap the sheets, confirm anything that doesn’t add up, and print the results.

Next.js 16 (App Router) and React 19. It talks to the [Geotekshap API](https://github.com/Ella-1/geoteckshap-prototype-backend) through its own `/api/*` route, so the session cookie is first-party and the API can stay private. See the API’s [docs/ARCHITECTURE.md](https://github.com/Ella-1/geoteckshap-prototype-backend/blob/feature/initial-build/docs/ARCHITECTURE.md) for how the four parts fit together.

## Run it

Start the API first (`docker compose up` in the backend repository). Then:

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open http://localhost:3000. Sign in with a demo account from the API’s seed (`engineer@laterite.example`, `Demo1234!`) or start a trial; the email code arrives in the API’s local inbox at http://localhost:8025.

To try photos without an AI key, start the API with `AI_PROVIDER=fake`.

## What’s in it

| Screen | What it does |
|---|---|
| Sign in, trial, email code, two-step code | Two-step sign-in asks for the authenticator code or a recovery code |
| Projects | Every project with how much of its checklist is in, values waiting for you, documents still being read |
| New project | What is being built (house, building, high-rise, road, bridge, dam, tower) decides which tests the report needs |
| Project | The checklist, the documents and their state; change the structure type |
| Upload (desktop) | Four steps: choose files → upload and check (quality first) → sort and match (fix the type) → confirm what the project now covers |
| Snap (phone) | A compulsory 15-second guide before a person’s first photo, then one photo per page; a bad photo is refused in seconds with what to fix |
| Document | Every value read, grouped by test; anything that doesn’t add up is orange with the reason; confirm, correct (the original is kept) or reject |
| Results and report | Tables by test, ready to print or save as PDF; marked DRAFT until everything is in and confirmed |
| Name soil | On every screen: a quick field description from a photo (“Reddish brown sandy CLAY”), copied for the log |
| Account | Two-step sign-in with a QR code and recovery codes; signed-in devices and sign-out |
| Notifications | When a document is read or needs you |

Phone layout: bottom tabs (Projects, Snap, New, Account) and the Name soil button above them.

## Security

- No tokens in the browser: an `HttpOnly` cookie set by the API, sent only to this site.
- Every change carries the `X-Geotekshap` header the API requires (CSRF).
- Content-Security-Policy allows only this site and the storage host; no framing; camera only for this site.
- Files go from the device straight to storage through short-lived signed links, with a SHA-256 fingerprint the API checks.

## Checks

```bash
npm run typecheck
npm run lint
npm run build
node e2e/journey.cjs   # the whole journey in a real browser, against a running stack (writes e2e/shots/)
```
