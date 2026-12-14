# Security

## Reporting a problem

Please do not open a public issue for a security problem. Use GitHub's private
[**Report a vulnerability**](../../security/advisories/new) button on this repository, and I will reply as soon as I can.

## How the app protects itself

| Area | What is done |
|---|---|
| Secrets | No secret is in the code or the git history. Settings come from environment variables (`.env.example` lists them with placeholders). |
| Admin | Admin actions need a signed, expiring token obtained with `ADMIN_KEY` (HMAC-SHA256, constant-time checks, 5 tries per 15 minutes per IP). Rotating the key signs every admin out. |
| Players | Team and host PINs are compared in constant time and limited to 8 wrong tries a minute per IP. Join tokens are random UUIDs. PINs are only ever sent to the host. |
| Abuse | Creating auctions is limited per IP and in total; idle auctions are removed after `IDLE_DAYS`. Request bodies and socket messages have size limits. |
| Proxy | Behind Caddy, the visitor IP is read from `X-Forwarded-For` only because `TRUST_PROXY` says one proxy is trusted, so it cannot be faked. |
| Browser | Helmet sets a Content Security Policy, HSTS (production), `nosniff`, a strict referrer policy and frame protection. |
| Data | Saved auctions are never committed (`data/` is git-ignored). |

## Known, accepted dependency warnings

`npm audit` reports moderate issues in `glob`, pulled in through `exceljs` → `archiver`.
They concern glob patterns on the server's own file system. This app only builds Excel files in memory and never passes
user input to `glob`, so they cannot be reached. Patched `unzipper` and `uuid` versions are forced with `overrides` in `package.json`.

