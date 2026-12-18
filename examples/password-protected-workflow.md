# Example: Password-Protected Archive Workflow (Zero Plaintext Passwords)

Karuzip's MCP server **forbids plaintext passwords in tool arguments and LLM conversations**. Instead, you store the password once in **Windows Credential Manager** under an alias, and pass only the alias name (`password_alias`) to MCP tools.

## 1. Register a Credential Alias Locally (Never in Chat)

An alias must match `^[a-z][a-z0-9_]{0,31}$` (lowercase letters, digits, underscores; 1–32 chars; starting with a letter).

Karuzip looks up a Windows **Generic Credential** with Target Name:

```text
Karuzip/secret/<alias>
```

For example, for alias `q4_payroll`:
- **Target Name:** `Karuzip/secret/q4_payroll`

You can register it using Karuzip's built-in secret management or Windows Credential Manager (Control Panel → Credential Manager → Windows Credentials → Add a generic credential with Internet or network address `Karuzip/secret/q4_payroll`).

> **PowerShell tip:** Never paste secrets into your AI chat history or save them in `.mcp.json` / shell history files.

## 2. Inspect, List, and Selectively Extract via `password_alias`

### Prompt Template

> Inspect `C:\work\archives\confidential-q4.7z` using `password_alias: "q4_payroll"`.
> 1. Run `karuzip_archive_list` to show me the file tree.
> 2. Preview extracting only `reports/summary.pdf` to `C:\work\archives\out` via `karuzip_archive_extract_selected` with `conflict_policy: "skip"` and `password_alias: "q4_payroll"`.
> 3. Wait for my approval before confirming with `confirm_token`.

### Step 1: List Encrypted Archive Contents

```json
{
  "tool": "karuzip_archive_list",
  "arguments": {
    "archive": "C:\\work\\archives\\confidential-q4.7z",
    "password_alias": "q4_payroll"
  }
}
```

### Step 2: Phase-1 Selective Extraction Preview

```json
{
  "tool": "karuzip_archive_extract_selected",
  "arguments": {
    "archive": "C:\\work\\archives\\confidential-q4.7z",
    "destination": "C:\\work\\archives\\out",
    "entries": [
      "reports/summary.pdf"
    ],
    "conflict_policy": "skip",
    "password_alias": "q4_payroll"
  }
}
```

### Step 3: Phase-2 Confirmed Selective Extraction

Repeat the identical call with the returned `confirm_token`.

## 3. CLI Alternative (`--password-stdin`)

In automated scripts using `karuzip-cli`, pass one UTF-8 password line via `stdin` rather than command-line arguments:

```powershell
# Example: feed secret from a secure local variable or secret manager into stdin
$secret | karuzip-cli --json archive.test --archive "C:\work\archives\confidential-q4.7z" --password-stdin
```

> Note: `--password-stdin` is the only global option accepted either before or after the archive action name (at most once). Never pass passwords in argv.
