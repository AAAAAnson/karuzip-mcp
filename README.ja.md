<div align="center">

# Karuzip MCP

### 書庫・画像・PDF を安全に自動化する Windows ローカル stdio MCP サーバー

**Claude・Codex・Cursor・Windsurf・VS Code Copilot から、明示的な roots 制限と 2 段階確認のもとで書庫・画像・PDF 処理を実行。100% ローカル stdio・通信ポートなし・平文パスワード禁止。**

[![MIT License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Karuzip v3.3.2](https://img.shields.io/badge/Karuzip-v3.3.2-2B6FD6.svg)](https://github.com/AAAAAnson/karuzip/releases/tag/v3.3.2)
[![MCP Protocol](https://img.shields.io/badge/MCP-2025--06--18_%7C_2024--11--05-8B5CF6.svg)](schemas/capabilities.json)
[![Microsoft Store](https://img.shields.io/badge/Microsoft_Store-9N9KD93CM84T-0078D4.svg)](https://apps.microsoft.com/detail/9N9KD93CM84T)

[English](README.md) · 日本語 · [简体中文](README.zh-CN.md)

</div>

---

## 特長

AI エージェントに生のシェルコマンドで解凍・圧縮を任せると、上書き事故・パストラバーサル・Shift-JIS 等の文字化け・チャット履歴へのパスワード露出といったリスクがつきまといます。

**Karuzip**（Rust + Tauri 製の軽量・広告なし・テレメトリなしの Windows 解凍/圧縮アプリ）には、安全境界を組み込んだローカル **stdio MCP サーバー（`karuzip-mcp`）** と **`karuzip-cli`** が標準同梱されています。

- **フェイルクローズな roots 制限:** クライアントの `roots/list` または起動引数 `--allow-root <フォルダー>` を明示するまで、書き込み系・収集系ツールは一切公開されません（既定は読み取り・制御の **6 ツール**のみ。「全許可」スイッチはありません）。
- **HMAC-SHA256 による 2 段階確認:** 書き込み・バッチ **14 ツール**は初回呼び出しで書き込みを行わずプレビューと 1 回限りの `confirm_token`（有効期限 10 分）を返し、同一引数＋同一状態の 2 回目呼び出しでのみ実行します。
- **平文パスワード禁止:** MCP スキーマは `password` 引数を受け付けません。暗号化書庫には Windows 資格情報マネージャーへ登録した `Karuzip/secret/<alias>` を `password_alias` で参照します。
- **文字化け事前検証 & 持久 Receipt:** 解凍前に `auto` / `utf8` / `cp932` / `cp949` / `gbk` / `big5` で一覧を確認可能。実行後は構造化 Receipt JSON と持久 `record_id` を返し、`karuzip_receipt_get` でいつでも監査できます。

> この MIT ライセンスの公開リポジトリは、**Karuzip v3.3.2** 向けのクライアント設定雛形（`configs/`）、機械可読スキーマ（`schemas/`）、公式 MCP Registry メタデータ（`server.json`）、安全なワークフロー例（`examples/`）、整合性検証スクリプト（`scripts/validate.mjs`）を提供します。

---

## クイックスタート（Windows 10/11 x64）

### 1. Karuzip v3.3.2+ をインストール

| 配布形態 | `karuzip-mcp` の提供方式 | SmartScreen |
|---|---|---|
| **[Microsoft Store 版](https://apps.microsoft.com/detail/9N9KD93CM84T)**（`9N9KD93CM84T`）*推奨* | Microsoft 署名の MSIX。1 つの `karuzip-cli.exe` を Windows **アプリ実行エイリアス**（`karuzip-cli.exe` / `karuzip-mcp.exe`）で切り替えて起動します。ユーザー `PATH` は変更しません。 | 警告なし（Microsoft 署名） |
| **[GitHub Releases NSIS 版](https://github.com/AAAAAnson/karuzip/releases/tag/v3.3.2)**（`Karuzip_3.3.2_x64-setup.exe`, 16.43 MB） | `Karuzip.exe` と同じフォルダーに `karuzip-cli.exe` / `karuzip-mcp.exe` を配置し、ユーザー `PATH` へ重複なく追加します（アンインストール時に追加分のみ削除）。 | 無署名 beta（SHA-256 を確認） |

> **Store 版の注意:** `karuzip-mcp` が見つからない場合は、Windows の **設定 → アプリ → アプリの詳細設定 → アプリ実行エイリアス** で **`karuzip-mcp.exe`** がオンになっているか確認してください。

動作確認（PowerShell）：

```powershell
karuzip-mcp --version
# 出力例: karuzip-mcp 3.3.2

karuzip-mcp --list-tools
# roots なし: 6 ツール

karuzip-mcp --allow-root "C:\work\archives" --list-tools
# 有効な --allow-root 指定時: 21 ツール
```

### 2. MCP クライアントへ登録

[`configs/`](configs/README.md) に Claude Desktop / Claude Code / Codex CLI / Cursor / Windsurf / VS Code Copilot 用の設定ファイルを収録しています。

```json
{
  "mcpServers": {
    "karuzip": {
      "command": "karuzip-mcp",
      "args": ["--locale", "ja", "--allow-root", "C:\\work\\archives"]
    }
  }
}
```

- `--locale ja` を指定すると、ツールの説明文や人間向け応答が日本語に固定されます（JSON 機械フィールドやエラーコードは不変）。
- 読み取り専用（6 ツール）で使いたい場合は `--allow-root` を省略してください。

---

## 全 21 MCP ツール一覧（Karuzip v3.3.2）

### roots なしで常時利用できる 6 ツール

| ツール名 | 分類 | 概要 |
|---|---|---|
| `karuzip_archive_inspect` | 読取 | 書庫の形式・件数・暗号化有無を取得（`archive.inspect`） |
| `karuzip_archive_list` | 読取 | 書庫内エントリー一覧を取得（既定 2,000 件・512 KB 予算） |
| `karuzip_archive_test` | 読取 | 展開せずに書庫の整合性を検査（`archive.test`） |
| `karuzip_actions_describe` | 定義 | 利用可能 Action の定義一覧（`karuzip-cli --json actions` と同一） |
| `karuzip_receipt_get` | 監査 | `record_id` で保存済み処理記録（Receipt）を読み戻し |
| `karuzip_task_cancel` | 制御 | 実行中の `tools/call` を `request_id` で即時取消 |

### roots 明示時に追加される 15 ツール（合計 21 ツール）

- **書庫書き込み（3・要 2 段階確認）:** `karuzip_archive_extract` / `karuzip_archive_extract_selected` / `karuzip_archive_compress`
- **ファイル収集（1・roots 内読取専用）:** `karuzip_file_collect`
- **単発画像・PDF（6・要 2 段階確認）:** `karuzip_image_transform` / `karuzip_pdf_merge` / `karuzip_pdf_extract` / `karuzip_pdf_split` / `karuzip_pdf_reorder` / `karuzip_pdf_compress`
- **バッチ処理（5・要 2 段階確認・`inputs` / 単巻 ZIP32 `archive`+`entries` / 混在 `sources` 対応）:** `karuzip_image_transform_batch` / `karuzip_pdf_merge_batch` / `karuzip_pdf_extract_batch` / `karuzip_pdf_split_batch` / `karuzip_pdf_reorder_batch`

## 同梱 `karuzip-cli`（13 Action）

`archive.inspect` / `archive.list` / `archive.test` / `archive.extract` / `archive.extract_selected` / `archive.compress` / `file.collect` / `image.transform` / `pdf.merge` / `pdf.extract` / `pdf.split` / `pdf.reorder` / `pdf.compress`（補助コマンド: `actions` / `receipt.get` / `repair-permissions`）。

## 仕様上の境界（誠実な開示）

- **対応形式の検証階層:** 登録 320 形式 / 自動テスト済 230 形式 / Windows 実機検証済 12 形式。
- **作成可能形式（9 形式）:** `zip` / `7z` / `tar` / `gzip` / `bzip2` / `xz` / `cab` / `iso`（UDF 1.02） / `wim`。**RAR は解凍専用**です（unRAR ライセンス遵守）。
- **対応言語（6 ロケール）:** `ja` / `en` / `ko` / `zh-CN` / `zh-TW` / `zh-HK`（`zh-MO` は `zh-HK` へ正規化）。

## 関連リンク

- **公式サイト:** https://karuzip.com/
- **Microsoft Store:** https://apps.microsoft.com/detail/9N9KD93CM84T
- **GitHub Releases:** https://github.com/AAAAAnson/karuzip
- **公式ベンチマーク:** https://github.com/AAAAAnson/karuzip-bench
- **セキュリティモデル詳細:** [`SECURITY.md`](SECURITY.md)
- **ワークフロー例:** [`examples/`](examples/README.md)
