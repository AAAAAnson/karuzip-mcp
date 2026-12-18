# Client Configuration Guide

Karuzip ships a local **stdio** MCP server (`karuzip-mcp`) on Windows. It opens **no listening network ports** and communicates strictly over JSON-RPC 2.0 on `stdin`/`stdout` (logs go to `stderr` only).

## 1. Install Karuzip (v3.3.2+)

Choose either distribution channel on Windows 10/11 (x64):

| Channel | How `karuzip-mcp` is exposed | Recommended for |
|---|---|---|
| **Microsoft Store** (`9N9KD93CM84T`) | Microsoft-signed MSIX (zero SmartScreen warning). Bundles one `karuzip-cli.exe` dispatched via two Windows **App Execution Aliases**: `karuzip-cli.exe` and `karuzip-mcp.exe`. Does **not** modify `PATH`. | Most Windows 11 users & enterprises |
| **NSIS Installer** (`Karuzip_3.3.2_x64-setup.exe`) | Installs standalone `karuzip-cli.exe` and `karuzip-mcp.exe` beside `Karuzip.exe` and adds that folder to user `PATH` (reopen terminal after install; uninstall removes only the entry it added). Currently unsigned beta. | Portable / scriptable setups or systems without Store |

- **Microsoft Store:** https://apps.microsoft.com/detail/9N9KD93CM84T
- **GitHub Releases (NSIS):** https://github.com/AAAAAnson/karuzip/releases/tag/v3.3.2

> **Microsoft Store tip:** If `karuzip-mcp` is not found in your terminal, open **Windows Settings → Apps → Advanced app settings → App execution aliases** and ensure **`karuzip-mcp.exe`** (and `karuzip-cli.exe`) are enabled.

## 2. Verify Locally Before Connecting a Client

```powershell
# Check installed version
karuzip-mcp --version

# Inspect active tools in read-only / control mode (6 tools)
karuzip-mcp --list-tools

# Inspect active tools with an existing allowed root directory (21 tools in v3.3.2)
karuzip-mcp --allow-root "C:\work\archives" --list-tools
```

## 3. Command-Line Flags

| Flag | Description |
|---|---|
| `--allow-root <dir>` | Explicitly grants an existing local directory for write, batch, and `karuzip_file_collect` tools. Repeat the flag to grant multiple directories. Combined as a union with client-declared MCP `roots/list`. |
| `--locale <tag>` / `--locale=<tag>` | Fixes the display language for tool descriptions and human-readable status messages for the lifetime of the server process (`en`, `ja`, `ko`, `zh-CN`, `zh-TW`, `zh-HK`; `zh-MO` normalizes to `zh-HK`). Machine JSON fields, stable error codes, and schemas never change with locale. |
| `--version` | Prints `karuzip-mcp <version>` and exits (self-diagnostic outside JSON-RPC). |
| `--list-tools` | Prints the active MCP tool list JSON array and exits (self-diagnostic outside JSON-RPC). |

> **Fail-closed default:** If you omit `--allow-root` and your MCP client does not supply `roots/list`, Karuzip exposes only the **6 read-only / control tools** (`karuzip_archive_inspect`, `karuzip_archive_list`, `karuzip_archive_test`, `karuzip_actions_describe`, `karuzip_receipt_get`, `karuzip_task_cancel`). There is no "allow everything" flag.

## 4. Ready-to-Use Client Snippets

Replace `C:\work\archives` with the exact directory (or directories) you want the agent to operate inside.

| Client | Snippet | Typical Config Path on Windows |
|---|---|---|
| **Claude Desktop** | [`claude-desktop.json`](./claude-desktop.json) | `%APPDATA%\Claude\claude_desktop_config.json` |
| **Claude Code** | [`claude-code.json`](./claude-code.json) | `.mcp.json` in project root (or `claude mcp add karuzip -- karuzip-mcp --locale en --allow-root "C:\work\archives"`) |
| **Codex CLI** | [`codex-cli.toml`](./codex-cli.toml) | `%USERPROFILE%\.codex\config.toml` |
| **Cursor** | [`cursor.json`](./cursor.json) | `%USERPROFILE%\.cursor\mcp.json` or `.cursor\mcp.json` |
| **Windsurf** | [`windsurf.json`](./windsurf.json) | `%USERPROFILE%\.codeium\windsurf\mcp_config.json` |
| **VS Code Copilot** | [`vscode-copilot.json`](./vscode-copilot.json) | `.vscode\mcp.json` |

### Read-Only Mode (Zero Write Tools)

If you only want an agent to inspect, list, and integrity-test archives without exposing any file-writing tools, simply remove `--allow-root`:

```json
{
  "mcpServers": {
    "karuzip": {
      "command": "karuzip-mcp",
      "args": ["--locale", "en"]
    }
  }
}
```
