# Security Model

Karuzip's MCP server (`karuzip-mcp`) is engineered around **fail-closed, local-only execution**. Every write operation is gated behind explicit filesystem roots, OS-backed randomness, and a two-step preview-and-confirm protocol before a single output byte is committed.

## 1. Local-Only Stdio Transport

- **No network listeners:** `karuzip-mcp` communicates exclusively over JSON-RPC 2.0 on `stdin` / `stdout` (protocol versions `2025-06-18` and `2024-11-05`). Diagnostic logs go to `stderr` only.
- **Zero telemetry, zero ads, zero cloud upload:** All archive, image, and PDF processing runs locally on your Windows machine.
- **Bounded protocol frames:** Frame lines are capped at `1 MiB` (`1,048,576` bytes), and `karuzip_archive_list` enforces a `512,000`-byte internal serialization budget with `default max_entries = 2000` to prevent runaway memory or context flooding.

## 2. Fail-Closed Roots & Path Isolation

- **Read-only by default (6 tools):** If neither the client (`roots/list`) nor `--allow-root <dir>` provides at least one valid root directory, **all 15 write, collection, and batch tools are omitted from `tools/list`** and cannot be called. There is no "allow everything" switch.
- **Canonical path containment:** Every destination, output directory, and root-scoped input is canonicalized before checking ancestry:
  - `..` traversal escaping a root is rejected (`mcp.roots_out_of_scope`).
  - Sibling-prefix paths (e.g., `C:\work\agent-2` when only `C:\work\agent` is allowed) are rejected via path-component boundary checks, never string prefix matching.
  - Symlinks or junctions resolving outside an allowed root are rejected.
  - All sources in a multi-source batch are checked against roots **before** reading the first source.
- **Non-destructive conflict policies:** `conflict_policy` is mandatory on extraction tools and accepts only `overwrite`, `skip`, or `rename-new`. Interactive `ask` is structurally excluded from the schema so headless agents cannot hang or ambiguously prompt.
- **Session output references (`output_ref`):** Intermediate outputs from a session can be chained via `{"output_ref": "sout-<64 lowercase hex>"}` and are re-verified against the current roots scope on every call.

## 3. Two-Step Preview & HMAC-SHA256 Confirmation

Every state-mutating tool (`karuzip_archive_extract`, `karuzip_archive_extract_selected`, `karuzip_archive_compress`, `karuzip_image_transform`, `karuzip_pdf_*`, and all `*_batch` tools — 14 write tools total; `karuzip_file_collect` is read-only within roots) enforces a strict two-phase protocol:

1. **Phase 1 — Read-Only Preview (no `confirm_token`):**
   - Executes zero writes and creates no final output files.
   - Computes a read observation digest of the planned inputs, entries, destination conflict counts, and output budgets.
   - Issues an ephemeral, single-use `confirm_token` with `expires_in_ms: 600000` (10 minutes).
2. **Phase 2 — Confirmed Execution (exact same arguments + `confirm_token`):**
   - Re-validates roots, arguments, and the read observation digest before executing.
   - Consumes the token immediately on validation.

### Token Cryptographic Properties

- **Algorithm:** `HMAC-SHA256` keyed with a **per-process 256-bit ephemeral secret** obtained from the OS CSPRNG at server startup. If the OS CSPRNG is unavailable, write tools fail closed and are not registered.
- **Cryptographic binding:** Each token binds:
  1. The exact tool name
  2. Canonical JSON of all arguments (excluding `confirm_token`)
  3. Canonical sorted snapshot of active roots
  4. The read observation digest (detects filesystem drift between preview and commit)
  5. Per-issuance generation counter (re-previewing generates a fresh token; consumed tokens cannot be revived)
- **Hard limits:** `TTL = 600,000 ms` (10 minutes), table cap `MAX_ISSUED = 256` tokens per process.
- **Opaque rejection:** Any mismatch, expiration, replay, or wrong tool collapses to a single closed error code (`mcp.confirm_token_invalid`) to avoid leaking oracle details.

## 4. Zero Plaintext Passwords

- **MCP schemas forbid plaintext passwords:** No MCP tool accepts a `password` argument (`additionalProperties: false` rejects unknown fields).
- **Windows Credential Manager aliases:** Encrypted archives accept only `password_alias` matching `^[a-z][a-z0-9_]{0,31}$`. Karuzip resolves the secret directly from Windows Credential Manager using the Generic Credential target name:
  ```text
  Karuzip/secret/<alias>
  ```
- **CLI password passing:** In `karuzip-cli`, passwords are passed via `--password-stdin` (one UTF-8 line on `stdin`), never as command-line arguments.
- **No persistence on disk or in receipts:** Passwords are never written to settings, receipts, logs, error messages, or progress events.

## 5. Archive & Format Safety Boundaries

- **RAR is extract-only:** `CREATABLE_FORMATS` strictly allows `zip`, `7z`, `tar`, `gzip`, `bzip2`, `xz`, `cab`, `iso`, `wim`. Creation requests for RAR, LZH, ARJ, etc. are rejected before issuing a confirmation token.
- **ZIP-archive batch guardrails:** Archive-backed media/PDF batch mode enforces single-volume ZIP32 verification with strict bounds (`max_files <= 64`, `max_entry_bytes <= 32 MiB`, `max_total_bytes <= 256 MiB`, `max_depth <= 32`) and rejects ZIP64, split volumes, SFX, unknown sizes, symlinks, and duplicate entry names.
- **Mixed-source MCP caps:** Mixed `sources` batch calls are capped at `4` sources, `16` media inputs, `8 KiB` combined entry names, and `16 KiB` total serialized arguments.
- **Out-of-band cancellation:** `karuzip_task_cancel` bypasses the serial execution queue to cancel an active `tools/call` by its JSON-RPC `request_id`, cleaning up partial output safely (never removing pre-existing directories).

## 6. Durable Receipts & Auditability

Every executed operation returns a structured Receipt JSON in `content[0].text` and, when persisted, a durable delivery descriptor (`delivery_version` + `record_id`) in `content[1].text`. Any agent or auditor can later retrieve that exact record using `karuzip_receipt_get` or `karuzip-cli --json receipt.get --record-id <id>`.

## Reporting a Vulnerability

If you discover a security issue in `karuzip-mcp`, `karuzip-cli`, or this companion repository:

- **Do not** open a public GitHub issue with exploit details.
- Email **support@karuzip.com** with reproduction steps, Karuzip version (`karuzip-mcp --version`), and Windows version.
- Include only synthetic or redacted test inputs — never send private user archives or credentials.
