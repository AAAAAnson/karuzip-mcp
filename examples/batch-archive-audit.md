# Example: Batch Archive Audit & Mixed-Source Media/PDF Pipeline

This workflow combines `karuzip_file_collect` (root-scoped read-only file discovery), `karuzip_archive_test`, and Karuzip's bounded batch tools (`karuzip_image_transform_batch` / `karuzip_pdf_merge_batch`).

## Part A: Batch Archive Integrity Audit

### Prompt Template

> Use `karuzip_file_collect` to find all `.zip`, `.7z`, and `.rar` files under `C:\work\archives\incoming` (recursive, max 100 files).
> For each archive found:
> 1. Run `karuzip_archive_inspect` and `karuzip_archive_test`.
> 2. Return a Markdown table with: file path, format, entry count, encrypted (`true`/`false`), and integrity status (`OK` / error code).
> Do not extract or modify any files.

### Step 1: Collect Target Archives Inside Allowed Roots

```json
{
  "tool": "karuzip_file_collect",
  "arguments": {
    "inputs": [
      "C:\\work\\archives\\incoming"
    ],
    "recursive": true,
    "extensions": [
      "zip",
      "7z",
      "rar"
    ],
    "max_files": 100
  }
}
```

> Because `karuzip_file_collect` is read-only (annotated `readOnlyHint: true`) and does not mutate disk state, it executes in one step — while still enforcing allowed roots (`--allow-root` / `roots/list`).

### Step 2: Inspect & Test Each Archive

Run `karuzip_archive_inspect` and `karuzip_archive_test` on each collected path.

---

## Part B: Mixed-Source PDF Merge Batch (Local Files + Single-Volume ZIP32)

Karuzip's 5 batch tools (`karuzip_image_transform_batch`, `karuzip_pdf_merge_batch`, `karuzip_pdf_extract_batch`, `karuzip_pdf_split_batch`, `karuzip_pdf_reorder_batch`) each support three mutually exclusive input modes:
1. `inputs` — local files/folders (or `{"output_ref": "sout-..."}` session outputs), up to 64 files
2. `archive` + `entries` — entries from a verified single-volume ZIP32 archive
3. `sources` — ordered mix of `kind: "files"` and `kind: "archive"` (up to 4 sources, 16 media inputs, 8 KiB entry names, 16 KiB total serialized arguments)

### Phase-1 Preview (Mixed Sources → Existing Output Directory)

```json
{
  "tool": "karuzip_pdf_merge_batch",
  "arguments": {
    "sources": [
      {
        "kind": "files",
        "inputs": [
          "C:\\work\\archives\\cover.pdf"
        ]
      },
      {
        "kind": "archive",
        "archive": "C:\\work\\archives\\appendices.zip",
        "entries": [
          "appendix-a.pdf",
          "appendix-b.pdf"
        ]
      }
    ],
    "output_directory": "C:\\work\\archives\\merged-out",
    "options": {
      "max_output_bytes": 33554432
    }
  }
}
```

After reviewing the preview (`preview.sources` order, planned output name `item-0001.pdf`, enforced byte budgets), re-invoke with `confirm_token` to execute.

> **Important:** `output_directory` must already exist and be inside an allowed root. Archive-backed batch branches strictly require single-volume ZIP32 archives (7z, ZIP64, split volumes, SFX, unknown sizes, and symlinks are rejected).
