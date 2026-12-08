# Threat model

The project's own security policy, with the controls and the limits it states, is `SECURITY.md` at the root of the
repository. Read it first; this file only scopes the scan.

## What this project does and where untrusted input enters

Trazum prices AI usage from logs and shortens prompts without calling a model. Untrusted input enters at:

- **Prompt text and usage logs** given to `@trazum/core` (`packages/core/src`): prompts, Claude Code / Codex /
  Gemini CLI transcripts, OpenTelemetry exports, provider usage CSV and JSON. Treat all of it as adversarial.
  The core runs many regular expressions over it, so super-linear matching is in scope.
- **The local HTTP API and the gateway proxy** in `packages/cli/src` (`serve*.ts`, `gateway-*.ts`): request
  bodies, headers and paths. Both bind `127.0.0.1`, compiled in, or a Unix socket the user names; there is no
  option to listen elsewhere. A page in the user's browser can still reach loopback, so a request is untrusted.
- **The MCP server** (`packages/mcp/src`): tool arguments from the MCP client.
- **A deployed web instance** (`apps/web`, Next.js): every route under `apps/web/app/api`, including GitHub
  sign-in and sessions (`auth/`), the account, the admin overview, shared links (`shares/`) and the prompt
  library (`prompts/`). This is the only public network surface.

## Components that matter most / least

- Most: `apps/web` route handlers (SSRF, auth, access control between accounts, injection into PostgreSQL),
  the gateway proxy (it forwards the caller's own provider key), and ReDoS or crashes in `packages/core` on
  hostile text.
- In scope but lower: the CLI reading local files the user points it at, and the VS Code extension (`apps/vscode`).
- Out of scope: `scripts/` (maintainer and CI tooling run on the repository's own files), `test/` and
  `**/test/**`, generated `wiki/` and `plugin/skills/`, and `.claude/skills/synced/` (third-party).

## How to exercise it

- `npm run test -w @trazum/core`, `-w @trazum/cli` and `-w @trazum/mcp` build, then run offline with `node --test`.
- `node packages/cli/dist/index.js --help` lists the CLI; `serve` starts the local HTTP API and `gateway` the proxy.
- The web app's store tests run against the in-memory store; the same contract against PostgreSQL runs only when
  `TRAZUM_TEST_DATABASE_URL` names an empty database, and is skipped otherwise.
- Some repository-meta tests in `@trazum/core` (changelog, releases, document counts) fail on a checkout
  without git history or tags. That is expected and is not a finding.

## How you rate severity

- Critical: remote code execution, or reading another account's data on a deployed web instance.
- High: SSRF from the web app reaching an address the operator did not allow; a provider key leaving the machine
  or reaching a log; auth bypass.
- Medium: denial of service from a single request or a single prompt (super-linear regex, unbounded memory).
- Low: anything needing local access the user already has, or a misleading cost figure with no security effect.

## Anything to leave alone

- `SECURITY.md`, "Known limits, stated rather than implied": the SSRF filter matches hostnames, not resolved
  addresses, and rate limits are per address. Both are documented and deliberate; report them only with a bypass
  beyond what is written there.
- A finding that needs a malicious dependency, a compromised runtime, or control of the operator's environment
  variables.
- Prompt text that changes what a downstream model does: Trazum shortens prompts, it does not sandbox models.
