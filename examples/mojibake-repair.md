# Example: Diagnosing & Fixing CJK Filename Mojibake

ZIP archives created on legacy Windows systems (Shift-JIS / CP932 in Japan, CP949 in Korea, GBK in Simplified Chinese, Big5 in Traditional Chinese) often omit the UTF-8 flag, causing garbled filenames when extracted with naive tools.

With `karuzip-mcp`, an agent can **preview candidate encodings read-only** before writing a single file to disk.

## Prompt Template

> Inspect `C:\work\archives\client-delivery.zip` using Karuzip.
> 1. Run `karuzip_archive_inspect` and `karuzip_archive_list` with `filename_encoding: "auto"`.
> 2. If any filenames look garbled (mojibake), compare `karuzip_archive_list` outputs using `"cp932"`, `"cp949"`, `"gbk"`, `"big5"`, and `"utf8"` until the names are cleanly readable.
> 3. Show me the decoded file list and ask me which encoding looks right before calling `karuzip_archive_extract` with `conflict_policy: "rename-new"` into `C:\work\archives\decoded-output`.

## Tool Call Sequence

### Step 1: Read-Only Encoding Probe (`cp932` example)

```json
{
  "tool": "karuzip_archive_list",
  "arguments": {
    "archive": "C:\\work\\archives\\client-delivery.zip",
    "filename_encoding": "cp932",
    "max_entries": 200
  }
}
```

Supported closed vocabulary for `filename_encoding`:
- `"auto"`
- `"utf8"`
- `"cp932"` (Japanese Shift-JIS / Windows-31J)
- `"cp949"` (Korean EUC-KR / Unified Hangul Code)
- `"gbk"` (Simplified Chinese)
- `"big5"` (Traditional Chinese)

### Step 2: Phase-1 Extraction Preview (No Writes Yet)

Once the human confirms `cp932` produces clean names:

```json
{
  "tool": "karuzip_archive_extract",
  "arguments": {
    "archive": "C:\\work\\archives\\client-delivery.zip",
    "destination": "C:\\work\\archives\\decoded-output",
    "filename_encoding": "cp932",
    "conflict_policy": "rename-new"
  }
}
```

Karuzip returns a read-only preview with planned entry count, conflict summary, and a single-use `confirm_token` (valid for 10 minutes / `600000` ms).

### Step 3: Phase-2 Confirmed Extraction

Re-send the **exact same arguments** plus the returned `confirm_token`:

```json
{
  "tool": "karuzip_archive_extract",
  "arguments": {
    "archive": "C:\\work\\archives\\client-delivery.zip",
    "destination": "C:\\work\\archives\\decoded-output",
    "filename_encoding": "cp932",
    "conflict_policy": "rename-new",
    "confirm_token": "<token-from-step-2>"
  }
}
```

## CLI Equivalent

```powershell
karuzip-cli --json --filename-encoding cp932 archive.list --archive "C:\work\archives\client-delivery.zip"
karuzip-cli --json --filename-encoding cp932 archive.extract --archive "C:\work\archives\client-delivery.zip" --destination "C:\work\archives\decoded-output" --conflict-policy rename-new
```
