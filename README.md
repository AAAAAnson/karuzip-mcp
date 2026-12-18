<div align="center">

# Karuzip MCP

### Safe, Local-First Windows MCP Server for Archives, Images & PDFs

**Give Claude, Codex, Cursor, Windsurf, and VS Code Copilot bounded, two-step-confirmed archive, image, and PDF automation — 100% local stdio, zero cloud uploads, zero plaintext passwords.**

[![MIT License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Karuzip v3.3.2](https://img.shields.io/badge/Karuzip-v3.3.2-2B6FD6.svg)](https://github.com/AAAAAnson/karuzip/releases/tag/v3.3.2)
[![MCP Protocol](https://img.shields.io/badge/MCP-2025--06--18_%7C_2024--11--05-8B5CF6.svg)](schemas/capabilities.json)
[![Windows Store](https://img.shields.io/badge/Microsoft_Store-9N9KD93CM84T-0078D4.svg)](https://apps.microsoft.com/detail/9N9KD93CM84T)
[![Transport](https://img.shields.io/badge/Transport-Local_stdio-10B981.svg)](SECURITY.md)

English · [日本語](README.ja.md) · [简体中文](README.zh-CN.md)

</div>

---

## Why Karuzip MCP?

Letting an AI agent run raw shell commands over archives and user files is brittle and risky: path traversal, silent overwrites, garbled CJK filenames (`Shift-JIS` / `CP949` / `GBK` / `Big5`), leaked archive passwords in chat logs, and runaway extraction bombs.

**Karuzip** (a lightweight, ad-free, zero-telemetry Windows archive/media client built with Rust + Tauri) ships a native local **stdio MCP server (`karuzip-mcp`)** and structured CLI (`karuzip-cli`) with defense-in-depth built directly into the protocol:

<table>
<tr>
<td width="25%">

**Fail-Closed Roots**

Exposes only **6 read-only / control tools** until explicit directory roots are granted via MCP `roots/list` or `--allow-root <dir>`. No "allow all" flag exists.

</td>
<td width="25%">

**2-Step HMAC Confirmation**

All **14 write & batch tools** preview first and issue a single-use, 10-minute `HMAC-SHA256` `confirm_token` bound to exact arguments, roots, and filesystem state.

</td>
<td width="25%">

**Zero Plaintext Passwords**

MCP schemas structurally forbid a `password` field. Encrypted archives resolve `password_alias` from **Windows Credential Manager** (`Karuzip/secret/<alias>`).

</td>
<td width="25%">

**CJK Mojibake & Durable Receipts**

Probe `auto` / `utf8` / `cp932` / `cp949` / `gbk` / `big5` before extracting. Every executed action emits a structured Receipt retrievable via `karuzip_receipt_get`.

</td>
</tr>
</table>

> This open-source (MIT) companion repository provides ready-to-use client configurations (`configs/`), exact machine-readable tool schemas (`schemas/`), Official MCP Registry metadata (`server.json`), safe agent workflow recipes (`examples/`), and automated parity validation (`scripts/validate.mjs`) for **Karuzip v3.3.2**.

---

## Quick Start (Windows 10/11 x64)

### Step 1: Install Karuzip v3.3.2+

| Distribution | How `karuzip-mcp` is installed | SmartScreen |
|---|---|---|
| **[Microsoft Store](https://apps.microsoft.com/detail/9N9KD93CM84T)** (`9N9KD93CM84T`) *(Recommended)* | Microsoft-signed MSIX. Bundles `karuzip-cli.exe` dispatched through Windows **App Execution Aliases** (`karuzip-cli.exe` and `karuzip-mcp.exe`). Does not modify `PATH`. | Zero warning (Microsoft-signed) |
| **[GitHub Releases NSIS](https://github.com/AAAAAnson/karuzip/releases/tag/v3.3.2)** (`Karuzip_3.3.2_x64-setup.exe`, 16.43 MB) | Installs standalone `karuzip-cli.exe` and `karuzip-mcp.exe` beside `Karuzip.exe` and adds that folder to user `PATH` (reopen terminal; clean uninstall). | Unsigned beta (verify SHA-256) |

Verify installation in PowerShell:

```powershell
karuzip-mcp --version
# Expected: karuzip-mcp 3.3.2

karuzip-mcp --list-tools
# Without --allow-root: prints 6 read-only/control tools

karuzip-mcp --allow-root "C:\work\archives" --list-tools
# With an existing allowed root: prints all 21 tools
```

> **Microsoft Store note:** Ensure **Windows Settings → Apps → Advanced app settings → App execution aliases → `karuzip-mcp.exe`** is toggled **On**.

### Step 2: Connect Your MCP Client

Copy a ready-made snippet from [`configs/`](configs/README.md) and replace `C:\work\archives` with the folder you want your agent to access:

- **Claude Desktop** → [`configs/claude-desktop.json`](configs/claude-desktop.json)
- **Claude Code** → [`configs/claude-code.json`](configs/claude-code.json) or run:
  ```powershell
  claude mcp add karuzip -- karuzip-mcp --locale en --allow-root "C:\work\archives"
  ```
- **Codex CLI** → [`configs/codex-cli.toml`](configs/codex-cli.toml)
- **Cursor** → [`configs/cursor.json`](configs/cursor.json)
- **Windsurf** → [`configs/windsurf.json`](configs/windsurf.json)
- **VS Code Copilot** → [`configs/vscode-copilot.json`](configs/vscode-copilot.json)

```json
{
  "mcpServers": {
    "karuzip": {
      "command": "karuzip-mcp",
      "args": ["--locale", "en", "--allow-root", "C:\\work\\archives"]
    }
  }
}
```

> Omit `--allow-root` if you want strictly read-only inspection/listing/testing (6 tools). Add multiple `--allow-root <dir>` flags to grant multiple directories.

---

## How Two-Step Confirmation Works

```text
Agent                          karuzip-mcp (local stdio)
  |                                      |
  |-- 1. karuzip_archive_extract ------->|  Reads archive + destination conflicts
  |      (no confirm_token)              |  Computes observation digest (0 writes)
  |<----- Preview + confirm_token -------|  HMAC-SHA256 token (10-min TTL, single-use)
  |                                      |
  |   [Agent / Human reviews preview]    |
  |                                      |
  |-- 2. karuzip_archive_extract ------->|  Re-checks roots, exact args & digest
  |      (same args + confirm_token)     |  Consumes token -> executes safely
  |<----- Receipt JSON + record_id ------|  Auditable later via karuzip_receipt_get
```

If any argument, allowed root, or inspected file state changes between Step 1 and Step 2, `karuzip-mcp` rejects the call with `mcp.confirm_token_invalid` before writing anything. See [`SECURITY.md`](SECURITY.md) for full details.

---

## Complete Tool Reference (21 MCP Tools in v3.3.2)

### Always Available Without Roots (6 Tools)

| Tool | Kind | Purpose | Key Parameters |
|---|---|---|---|
| `karuzip_archive_inspect` | Read | Inspect format, entry count, and encryption status | `archive`*, `filename_encoding`, `password_alias` |
| `karuzip_archive_list` | Read | List archive entries (default up to 2,000; 512 KB wire budget) | `archive`*, `filename_encoding`, `password_alias`, `max_entries` |
| `karuzip_archive_test` | Read | Verify archive integrity without extracting | `archive`*, `filename_encoding`, `password_alias` |
| `karuzip_actions_describe` | Meta | Return canonical Action definitions (mirrors `karuzip-cli --json actions`) | *(none)* |
| `karuzip_receipt_get` | Audit | Fetch a persisted operation Receipt by ID (`readOnlyHint: true`) | `record_id`* |
| `karuzip_task_cancel` | Control | Cancel an in-flight `tools/call` out-of-band (bypasses serial queue) | `request_id`* |

### Unlocked With Explicit Roots + OS CSPRNG (15 Additional Tools → 21 Total)

| Tool | 2-Step Confirm | Purpose | Key Parameters |
|---|---|---|---|
| `karuzip_archive_extract` | Yes | Extract an archive into an allowed root | `archive`*, `destination`*, `conflict_policy`* (`overwrite`\|`skip`\|`rename-new`), `filename_encoding`, `password_alias`, `confirm_token` |
| `karuzip_archive_extract_selected` | Yes | Extract specific archive entries (`/`-separated original names) | `archive`*, `destination`*, `entries`*, `conflict_policy`*, `filename_encoding`, `password_alias`, `confirm_token` |
| `karuzip_archive_compress` | Yes | Create a new archive (`zip`, `7z`, `tar`, `gzip`, `bzip2`, `xz`, `cab`, `iso`, `wim`) | `output`*, `inputs`*, `format`*, `profile`, `solid`, `volume_size`, `filename_encoding`, `password_alias`, `confirm_token` |
| `karuzip_file_collect` | No *(read-only)* | Bounded file discovery inside allowed roots (`readOnlyHint: true`, max 1,024 files) | `inputs`*, `recursive`, `extensions`, `max_files`, `max_total_bytes`, `exclude_output_directories` |
| `karuzip_image_transform` | Yes | Convert/resize/rotate/flip an image (`png`, `jpeg`, `webp_lossless`, max 32 MiB / 16,384 px) | `input`*, `output`*, `options`* (`format`*, `quality`, `width`, `height`, `rotate`, …), `confirm_token` |
| `karuzip_pdf_merge` | Yes | Merge up to 32 PDFs in input order into a new PDF | `inputs`*, `outputs`*, `options`*, `confirm_token` |
| `karuzip_pdf_extract` | Yes | Extract 1-based page ranges (e.g. `1-3,5`) into a new PDF | `inputs`*, `outputs`*, `options`* (`ranges`*), `confirm_token` |
| `karuzip_pdf_split` | Yes | Split a PDF into explicit files using page groups (e.g. `1-3;4-6`) | `inputs`*, `outputs`*, `options`* (`groups`*), `confirm_token` |
| `karuzip_pdf_reorder` | Yes | Reorder PDF pages (e.g. `3,1,2`) into a new PDF | `inputs`*, `outputs`*, `options`* (`pages`*), `confirm_token` |
| `karuzip_pdf_compress` | Yes | Compress a PDF (`structure` cleanup or `rgb_images` JPEG q75 / 1600 px) | `inputs`*, `outputs`*, `options`* (`profile`*), `confirm_token` |
| `karuzip_image_transform_batch` | Yes | Batch image conversion from `inputs`, single-volume ZIP32 `archive`+`entries`, or mixed `sources` | `output_directory`*, `options`*, + one of `inputs` / (`archive`+`entries`) / `sources`, `confirm_token` |
| `karuzip_pdf_merge_batch` | Yes | Batch PDF merge from local files, single-volume ZIP32, or mixed `sources` | `output_directory`*, `options`*, + one of `inputs` / (`archive`+`entries`) / `sources`, `confirm_token` |
| `karuzip_pdf_extract_batch` | Yes | Batch PDF page extraction (`options.ranges`) | `output_directory`*, `options`*, + one of `inputs` / (`archive`+`entries`) / `sources`, `confirm_token` |
| `karuzip_pdf_split_batch` | Yes | Batch PDF split (`options.groups`) | `output_directory`*, `options`*, + one of `inputs` / (`archive`+`entries`) / `sources`, `confirm_token` |
| `karuzip_pdf_reorder_batch` | Yes | Batch PDF page reorder (`options.pages`) | `output_directory`*, `options`*, + one of `inputs` / (`archive`+`entries`) / `sources`, `confirm_token` |

Full machine-readable JSON Schemas are in [`schemas/tools-v3.3.2.json`](schemas/tools-v3.3.2.json) and [`schemas/capabilities.json`](schemas/capabilities.json).

---

## Companion `karuzip-cli` (13 Actions)

`karuzip-mcp` shares the exact same Rust execution facade and receipt engine as `karuzip-cli`:

- **Archive (6):** `archive.inspect`, `archive.list`, `archive.test`, `archive.extract`, `archive.extract_selected`, `archive.compress`
- **Collection & Image (2):** `file.collect`, `image.transform` *(supports `--batch`)*
- **PDF (5):** `pdf.merge`, `pdf.extract`, `pdf.split`, `pdf.reorder` *(all 4 support `--batch`)*, `pdf.compress`
- **Utilities:** `actions`, `receipt.get --record-id <id>`, `repair-permissions [--check] [--scope ...] [--yes]`
- **Global flags:** `--json`, `--delivery-json`, `--locale <tag>`, `--request-id <id>`, `--filename-encoding <auto|utf8|cp932|cp949|gbk|big5>`, `--password-stdin`

```powershell
# Inspect available actions as structured JSON
karuzip-cli --json actions

# Test an encrypted archive safely via stdin (never argv)
$secret | karuzip-cli --json archive.test --archive "C:\work\archives\secure.7z" --password-stdin
```

---

## Honest Format & Platform Boundaries

- **Windows 10/11 x64 only** for desktop/CLI/MCP binaries (for browser-only zero-upload tools on any OS, see [karuzip.com/en/tools/](https://karuzip.com/en/tools/)).
- **Extraction format verification tiers:** 320 registered formats / 230 automated-tested / 12 Windows real-machine verified.
- **Archive creation (9 formats):** `zip`, `7z`, `tar`, `gzip`, `bzip2`, `xz`, `cab`, `iso` (UDF 1.02), `wim`.
- **RAR is extract-only** (in compliance with the unRAR license; `archive.compress` rejects RAR before issuing a confirmation token).
- **6 UI & headless locales:** `ja`, `en`, `ko`, `zh-CN`, `zh-TW`, `zh-HK` (`zh-MO` normalizes to `zh-HK`).
- **Reproducible benchmarks:** See [`AAAAAnson/karuzip-bench`](https://github.com/AAAAAnson/karuzip-bench).

---

## Safe Workflow Examples

- [`examples/mojibake-repair.md`](examples/mojibake-repair.md) — Diagnose & extract legacy Shift-JIS / CP949 / GBK / Big5 ZIPs cleanly
- [`examples/safe-inspect-before-extract.md`](examples/safe-inspect-before-extract.md) — Inspect → test → preview → confirm → audit receipt
- [`examples/batch-archive-audit.md`](examples/batch-archive-audit.md) — Multi-archive integrity audit + mixed-source PDF/image batch pipeline
- [`examples/password-protected-workflow.md`](examples/password-protected-workflow.md) — Windows Credential Manager (`Karuzip/secret/<alias>`) with zero plaintext passwords

## Validation

Run the zero-dependency Node.js validator (`Node >= 18`) to verify all configs, `server.json`, `smithery.yaml`, and all 21 tool schemas:

```powershell
node scripts/validate.mjs

# If Karuzip v3.3.2+ is installed locally, verify live parity against karuzip-mcp --list-tools:
node scripts/validate.mjs --live
```

## Links

- **Official Website:** https://karuzip.com/
- **Microsoft Store:** https://apps.microsoft.com/detail/9N9KD93CM84T
- **GitHub Releases:** https://github.com/AAAAAnson/karuzip
- **Benchmarks:** https://github.com/AAAAAnson/karuzip-bench
- **Security Policy:** [`SECURITY.md`](SECURITY.md)
- **License:** [MIT](LICENSE)
