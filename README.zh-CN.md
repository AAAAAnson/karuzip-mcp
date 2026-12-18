<div align="center">

# Karuzip MCP

### 安全、本地优先的 Windows 压缩包 / 图片 / PDF MCP 服务器

**让 Claude、Codex、Cursor、Windsurf、VS Code Copilot 在显式目录边界与两步确认保护下自动处理压缩包、图片和 PDF — 纯本地 stdio、零网络监听、零明文密码。**

[![MIT License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Karuzip v3.3.2](https://img.shields.io/badge/Karuzip-v3.3.2-2B6FD6.svg)](https://github.com/AAAAAnson/karuzip/releases/tag/v3.3.2)
[![MCP Protocol](https://img.shields.io/badge/MCP-2025--06--18_%7C_2024--11--05-8B5CF6.svg)](schemas/capabilities.json)
[![Microsoft Store](https://img.shields.io/badge/Microsoft_Store-9N9KD93CM84T-0078D4.svg)](https://apps.microsoft.com/detail/9N9KD93CM84T)

[English](README.md) · [日本語](README.ja.md) · 简体中文

</div>

---

## 为什么选择 Karuzip MCP

让 AI Agent 直接调用命令行解压/压缩本地文件存在不少隐患：路径穿越、静默覆盖已有文件、日/韩/中跨平台文件名乱码（`Shift-JIS` / `CP949` / `GBK` / `Big5`）、把压缩包密码明文暴露在对话历史里。

**Karuzip**（基于 Rust + Tauri 的轻量、无广告、零遥测 Windows 解压/压缩软件）内置原生本地 **stdio MCP 服务器（`karuzip-mcp`）** 与 **`karuzip-cli`**，将安全边界直接做进协议层：

- **默认只读（Fail-Closed Roots）：** 在客户端通过 `roots/list` 或启动参数 `--allow-root <目录>` 显式授权目录前，仅注册 **6 个只读/控制工具**，绝不暴露写入或批量工具，也不存在“全盘放行”开关。
- **两步 HMAC-SHA256 确认：** 全部 **14 个写入与批处理工具**首次调用只返回只读预览与一次性 `confirm_token`（10 分钟有效，绑定工具名、规范化参数、roots 快照与文件观测摘要），仅在二次携带完全一致的参数与 token 调用时才真正写入磁盘。
- **严禁明文密码：** MCP 工具 schema 从结构上禁止 `password` 字段；加密压缩包仅接受 `password_alias`，由 Karuzip 从 **Windows 凭据管理器**（目标名 `Karuzip/secret/<alias>`）安全读取。
- **乱码预检与持久化回执：** 解压前可用 `auto` / `utf8` / `cp932` / `cp949` / `gbk` / `big5` 只读预览文件名；每次执行都会产出结构化 Receipt JSON 与持久化 `record_id`，可随时用 `karuzip_receipt_get` 回查审计。

> 本 MIT 开源配套仓库提供 **Karuzip v3.3.2** 的即用客户端配置（`configs/`）、精确机器可读 Schema（`schemas/`）、Official MCP Registry 清单（`server.json`）、安全自动化提示词范例（`examples/`）及自动校验脚本（`scripts/validate.mjs`）。

---

## 快速开始（Windows 10/11 x64）

### 第一步：安装 Karuzip v3.3.2+

| 安装渠道 | `karuzip-mcp` 启动方式 | SmartScreen 说明 |
|---|---|---|
| **[Microsoft Store 版](https://apps.microsoft.com/detail/9N9KD93CM84T)**（`9N9KD93CM84T`）*推荐* | 微软签名 MSIX，内置单个 `karuzip-cli.exe` 并通过 Windows **应用执行别名**（`karuzip-cli.exe` / `karuzip-mcp.exe`）分发，不修改 `PATH`。 | 零警告（微软签名） |
| **[GitHub Releases NSIS 版](https://github.com/AAAAAnson/karuzip/releases/tag/v3.3.2)**（`Karuzip_3.3.2_x64-setup.exe`, 16.43 MB） | 在 `Karuzip.exe` 同目录安装独立的 `karuzip-cli.exe` 与 `karuzip-mcp.exe`，并自动去重写入用户 `PATH`（卸载时仅移除自身条目）。 | 无签名 beta（请校验 SHA-256） |

> **Store 版提示：** 如命令行提示找不到 `karuzip-mcp`，请前往 Windows **设置 → 应用 → 高级应用设置 → 应用执行别名**，确认已开启 **`karuzip-mcp.exe`**。

在 PowerShell 中自检：

```powershell
karuzip-mcp --version
# 输出: karuzip-mcp 3.3.2

karuzip-mcp --list-tools
# 未传 --allow-root: 返回 6 个只读/控制工具

karuzip-mcp --allow-root "C:\work\archives" --list-tools
# 传入已存在的授权目录: 返回全部 21 个工具
```

### 第二步：配置 MCP 客户端

直接复用 [`configs/`](configs/README.md) 中的配置片段（支持 Claude Desktop、Claude Code、Codex CLI、Cursor、Windsurf、VS Code Copilot）：

```json
{
  "mcpServers": {
    "karuzip": {
      "command": "karuzip-mcp",
      "args": ["--locale", "zh-CN", "--allow-root", "C:\\work\\archives"]
    }
  }
}
```

- 可通过 `--locale zh-CN`（或 `zh-TW` / `zh-HK` / `en` / `ja` / `ko`）固定工具描述和人类可读信息的语言；JSON 字段名与错误码保持稳定不变。
- 若只需只读查验压缩包（6 工具），直接去掉 `--allow-root` 参数即可。

---

## 21 个 MCP 工具总览（Karuzip v3.3.2）

### 无需 roots 始终可用的 6 个工具

| 工具名 | 类别 | 用途 |
|---|---|---|
| `karuzip_archive_inspect` | 只读 | 读取压缩包格式、条目数与加密状态（`archive.inspect`） |
| `karuzip_archive_list` | 只读 | 列出压缩包条目（默认最多 2,000 条，512 KB 响应预算） |
| `karuzip_archive_test` | 只读 | 校验压缩包完整性而不写入磁盘（`archive.test`） |
| `karuzip_actions_describe` | 元数据 | 返回与 `karuzip-cli --json actions` 一致的 Action 定义清单 |
| `karuzip_receipt_get` | 审计 | 按 `record_id` 回查本地持久化操作回执（Receipt） |
| `karuzip_task_cancel` | 控制 | 按 JSON-RPC `request_id` 带外即时取消正在执行的任务 |

### 授权 roots 后解锁的 15 个工具（共 21 个）

- **压缩包写入（3 个，两步确认）：** `karuzip_archive_extract`、`karuzip_archive_extract_selected`、`karuzip_archive_compress`
- **目录文件收集（1 个，roots 内只读）：** `karuzip_file_collect`
- **单文件图片 / PDF（6 个，两步确认）：** `karuzip_image_transform`、`karuzip_pdf_merge`、`karuzip_pdf_extract`、`karuzip_pdf_split`、`karuzip_pdf_reorder`、`karuzip_pdf_compress`
- **批量处理（5 个，两步确认，支持本地 `inputs`、单卷 ZIP32 `archive`+`entries`、混合 `sources` 三种模式）：** `karuzip_image_transform_batch`、`karuzip_pdf_merge_batch`、`karuzip_pdf_extract_batch`、`karuzip_pdf_split_batch`、`karuzip_pdf_reorder_batch`

## 配套 `karuzip-cli`（13 个 Action）

`archive.inspect`、`archive.list`、`archive.test`、`archive.extract`、`archive.extract_selected`、`archive.compress`、`file.collect`、`image.transform`、`pdf.merge`、`pdf.extract`、`pdf.split`、`pdf.reorder`、`pdf.compress`（外加 `actions`、`receipt.get`、`repair-permissions` 工具命令）。

## 能力边界与透明说明

- **解压格式验证分层：** 注册 320 种格式 / 自动测试 230 种 / Windows 实机验证 12 种。
- **支持创建的压缩格式（9 种）：** `zip`、`7z`、`tar`、`gzip`、`bzip2`、`xz`、`cab`、`iso`（UDF 1.02）、`wim`。**RAR 仅支持解压**（遵守 unRAR 许可协议）。
- **多语言支持（6 种）：** `ja`、`en`、`ko`、`zh-CN`、`zh-TW`、`zh-HK`（`zh-MO` 归一到 `zh-HK`）。

## 校验与相关链接

```powershell
node scripts/validate.mjs
```

- **官方网站：** https://karuzip.com/
- **Microsoft Store：** https://apps.microsoft.com/detail/9N9KD93CM84T
- **GitHub Releases：** https://github.com/AAAAAnson/karuzip
- **公开基准测试：** https://github.com/AAAAAnson/karuzip-bench
- **安全模型详解：** [`SECURITY.md`](SECURITY.md)
- **自动化示例：** [`examples/`](examples/README.md)
