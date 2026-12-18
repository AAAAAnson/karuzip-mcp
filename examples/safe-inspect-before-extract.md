# Example: Safe Inspect-Before-Extract Workflow

Never blindly extract an untrusted or large archive. This pattern uses Karuzip's read-only tools first, checks integrity, previews conflicts with an explicit `conflict_policy`, and records a durable audit receipt.

## Prompt Template

> Safely inspect and extract `C:\work\archives\vendor-drop.7z` into `C:\work\archives\staging`:
> 1. Run `karuzip_archive_inspect` and `karuzip_archive_test` first. Stop immediately if the archive fails integrity testing or is encrypted.
> 2. List up to 200 entries via `karuzip_archive_list` and summarize the folder layout, total entry count, and any suspicious executable files.
> 3. Call `karuzip_archive_extract` **without** `confirm_token` using `conflict_policy: "skip"` to generate a preview.
> 4. Show me the preview summary (conflicts, planned count, token expiry) and wait for my approval before sending the second call with `confirm_token`.
> 5. After extraction finishes, verify the durable receipt with `karuzip_receipt_get`.

## Tool Call Sequence

### 1. Inspect Metadata & Integrity

```json
{
  "tool": "karuzip_archive_inspect",
  "arguments": {
    "archive": "C:\\work\\archives\\vendor-drop.7z"
  }
}
```

```json
{
  "tool": "karuzip_archive_test",
  "arguments": {
    "archive": "C:\\work\\archives\\vendor-drop.7z"
  }
}
```

### 2. List Entries (Bounded)

```json
{
  "tool": "karuzip_archive_list",
  "arguments": {
    "archive": "C:\\work\\archives\\vendor-drop.7z",
    "max_entries": 200
  }
}
```

### 3. Phase-1 Preview (Read-Only)

```json
{
  "tool": "karuzip_archive_extract",
  "arguments": {
    "archive": "C:\\work\\archives\\vendor-drop.7z",
    "destination": "C:\\work\\archives\\staging",
    "conflict_policy": "skip"
  }
}
```

### 4. Phase-2 Confirmed Execution

After reviewing the preview (and within the 10-minute `expires_in_ms` window), repeat the identical payload with `confirm_token`:

```json
{
  "tool": "karuzip_archive_extract",
  "arguments": {
    "archive": "C:\\work\\archives\\vendor-drop.7z",
    "destination": "C:\\work\\archives\\staging",
    "conflict_policy": "skip",
    "confirm_token": "<token-from-preview>"
  }
}
```

> **Note:** If any file in the archive or destination changes between preview and confirmation, or if any argument differs, Karuzip rejects the token with `mcp.confirm_token_invalid` and performs zero writes.

### 5. Audit the Durable Receipt

Take the `record_id` returned in `content[1].text` and read back the persisted receipt:

```json
{
  "tool": "karuzip_receipt_get",
  "arguments": {
    "record_id": "<record-id-from-delivery-json>"
  }
}
```
