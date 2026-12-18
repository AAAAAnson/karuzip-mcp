# Safe Automation Examples

Each workflow below shows how to drive `karuzip-mcp` safely from an AI agent (Claude Desktop, Claude Code, Codex CLI, Cursor, Windsurf, or VS Code Copilot) while respecting Karuzip's fail-closed roots, two-step confirmation, and zero-plaintext-password guarantees.

| Example | What it demonstrates | Tools used |
|---|---|---|
| [`mojibake-repair.md`](./mojibake-repair.md) | Diagnose garbled Japanese/Korean/Chinese filenames (`cp932`, `cp949`, `gbk`, `big5`, `utf8`) before extracting | `karuzip_archive_inspect`, `karuzip_archive_list`, `karuzip_archive_extract` |
| [`safe-inspect-before-extract.md`](./safe-inspect-before-extract.md) | Full inspect → integrity test → preview → human review → `confirm_token` extract → receipt verification loop | `karuzip_archive_inspect`, `karuzip_archive_test`, `karuzip_archive_extract`, `karuzip_receipt_get` |
| [`batch-archive-audit.md`](./batch-archive-audit.md) | Collect files inside roots, audit multiple archives, and run bounded mixed-source image/PDF batches | `karuzip_file_collect`, `karuzip_archive_test`, `karuzip_image_transform_batch`, `karuzip_pdf_merge_batch` |
| [`password-protected-workflow.md`](./password-protected-workflow.md) | Store an archive password in Windows Credential Manager (`Karuzip/secret/<alias>`) and work with encrypted archives without ever pasting a plaintext password into an LLM prompt | `karuzip_archive_inspect`, `karuzip_archive_list`, `karuzip_archive_extract_selected` |
