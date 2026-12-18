# Contributing to Karuzip MCP Companion

Thank you for helping make local Windows archive, image, and PDF automation safer and easier for MCP users!

## What Belongs in This Repository

This repository is the MIT-licensed companion for Karuzip's built-in `karuzip-mcp` stdio server and `karuzip-cli`:

- **Client configuration snippets (`configs/`)** for MCP hosts (Claude Desktop, Claude Code, Codex CLI, Cursor, Windsurf, VS Code Copilot, and others)
- **Machine-readable capability manifests & JSON schemas (`schemas/`)** mirroring shipped Karuzip releases
- **Safe automation prompts & workflow recipes (`examples/`)** demonstrating two-step confirmation, encoding inspection, batch auditing, and credential-alias usage
- **Documentation & translations (`README.md`, `README.ja.md`, `README.zh-CN.md`, `SECURITY.md`)**

> Note: Karuzip's desktop/CLI/MCP application binaries are distributed via [Microsoft Store (`9N9KD93CM84T`)](https://apps.microsoft.com/detail/9N9KD93CM84T) and [GitHub Releases (`AAAAAnson/karuzip`)](https://github.com/AAAAAnson/karuzip/releases). For app bug reports or format requests, open an issue on `AAAAAnson/karuzip` or email `support@karuzip.com`.

## Truthfulness & Schema Parity Rules

1. **Never invent tool names, flags, or parameters.** Every tool name, enum value, limit, and required field in `schemas/` and `README*.md` must match an actual shipped Karuzip release (verifiable via `karuzip-mcp --allow-root "<dir>" --list-tools`).
2. **Never put plaintext passwords or secrets** in examples, configs, or schemas. Always demonstrate `password_alias` (Windows Credential Manager `Karuzip/secret/<alias>`) for MCP and `--password-stdin` for CLI.
3. **Never recommend disabling safety boundaries** (such as exposing broad system roots like `C:\` to write tools).
4. **Run the validator before opening a PR:**

```powershell
node scripts/validate.mjs
```

If you have Karuzip v3.3.2+ installed locally, you can also run live schema parity validation against your installed `karuzip-mcp`:

```powershell
node scripts/validate.mjs --live
```

## Pull Request Checklist

- [ ] `node scripts/validate.mjs` passes with zero errors
- [ ] All JSON/TOML/YAML snippets parse cleanly and use realistic, safe example paths (`C:\work\...`)
- [ ] New client configs are documented in `configs/README.md`
- [ ] No personal paths, internal IPs, or credentials are included
