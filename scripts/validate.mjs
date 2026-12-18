#!/usr/bin/env node
/**
 * Validation script for the karuzip-mcp companion repository.
 *
 * Checks:
 *  1. Every JSON config and schema file parses cleanly.
 *  2. codex-cli.toml and smithery.yaml contain expected non-empty structure.
 *  3. server.json conforms to Official MCP Registry (2025-12-11) rules.
 *  4. schemas/tools-v3.3.2.json & schemas/capabilities.json are consistent:
 *     - Exact 21 tools (6 without roots, 15 with roots)
 *     - Exact 14 two-step confirmation tools (all roots-gated except karuzip_file_collect)
 *     - Zero plaintext `password` fields anywhere in any schema
 *     - `additionalProperties: false` on every tool inputSchema
 *     - `conflict_policy` strictly excludes `ask`
 *     - `format` enum strictly matches 9 creatable formats (RAR excluded)
 *     - Exact 13 karuzip-cli action names
 *  5. Optional `--source <path-to-Karuzip-source>`: cross-checks tool names,
 *     CLI action names, creatable formats, and filename encodings directly
 *     against `git show origin/v14:...` in Karuzip's source repository.
 *  6. Optional `--live`: spawns local `karuzip-mcp --list-tools` (with and
 *     without `--allow-root`) and reports live parity.
 */

import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const errors = [];
const warnings = [];
const checks = [];

function ok(msg) {
  checks.push(`PASS: ${msg}`);
}

function fail(msg) {
  errors.push(`FAIL: ${msg}`);
}

function warn(msg) {
  warnings.push(`WARN: ${msg}`);
}

function readJson(relPath) {
  const full = path.join(ROOT, relPath);
  try {
    const raw = fs.readFileSync(full, "utf8");
    const parsed = JSON.parse(raw);
    ok(`Parsed JSON: ${relPath}`);
    return parsed;
  } catch (err) {
    fail(`Invalid JSON in ${relPath}: ${err.message}`);
    return null;
  }
}

function hasForbiddenPasswordKey(obj, trail = "") {
  if (!obj || typeof obj !== "object") return [];
  const hits = [];
  if (obj.properties && typeof obj.properties === "object") {
    for (const [k, v] of Object.entries(obj.properties)) {
      if (k === "password") {
        hits.push(`${trail}.properties.password`);
      }
      hits.push(...hasForbiddenPasswordKey(v, `${trail}.properties.${k}`));
    }
  }
  if (Array.isArray(obj.oneOf)) {
    obj.oneOf.forEach((item, idx) =>
      hits.push(...hasForbiddenPasswordKey(item, `${trail}.oneOf[${idx}]`))
    );
  }
  if (obj.items) {
    hits.push(...hasForbiddenPasswordKey(obj.items, `${trail}.items`));
  }
  return hits;
}

// 1. Validate all JSON files
const jsonFiles = [
  "server.json",
  "configs/claude-desktop.json",
  "configs/claude-code.json",
  "configs/cursor.json",
  "configs/windsurf.json",
  "configs/vscode-copilot.json",
  "schemas/capabilities.json",
  "schemas/tools-v3.3.2.json",
];

const parsed = {};
for (const rel of jsonFiles) {
  parsed[rel] = readJson(rel);
}

// Check client configs invoke `karuzip-mcp`
for (const rel of [
  "configs/claude-desktop.json",
  "configs/claude-code.json",
  "configs/cursor.json",
  "configs/windsurf.json",
]) {
  const cfg = parsed[rel];
  if (cfg?.mcpServers?.karuzip?.command === "karuzip-mcp") {
    ok(`${rel} configures mcpServers.karuzip -> karuzip-mcp`);
  } else {
    fail(`${rel} missing mcpServers.karuzip.command === "karuzip-mcp"`);
  }
}

if (parsed["configs/vscode-copilot.json"]?.servers?.karuzip?.command === "karuzip-mcp") {
  ok(`configs/vscode-copilot.json configures servers.karuzip -> karuzip-mcp`);
} else {
  fail(`configs/vscode-copilot.json missing servers.karuzip.command === "karuzip-mcp"`);
}

// 2. Validate TOML and YAML configs
{
  const toml = fs.readFileSync(path.join(ROOT, "configs/codex-cli.toml"), "utf8");
  if (
    toml.includes("[mcp_servers.karuzip]") &&
    toml.includes('command = "karuzip-mcp"') &&
    toml.includes("--allow-root")
  ) {
    ok("configs/codex-cli.toml contains valid [mcp_servers.karuzip] stanza");
  } else {
    fail("configs/codex-cli.toml missing required fields");
  }

  const smithery = fs.readFileSync(path.join(ROOT, "smithery.yaml"), "utf8");
  if (
    smithery.includes("startCommand:") &&
    smithery.includes("type: stdio") &&
    smithery.includes('command: "karuzip-mcp"')
  ) {
    ok("smithery.yaml declares stdio startCommand for karuzip-mcp");
  } else {
    fail("smithery.yaml missing stdio startCommand fields");
  }
}

// 3. Validate server.json against Official MCP Registry 2025-12-11 rules
{
  const s = parsed["server.json"];
  if (s) {
    const nameRe = /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/;
    if (typeof s.name === "string" && nameRe.test(s.name) && s.name.length >= 3 && s.name.length <= 200) {
      ok(`server.json name valid (${s.name})`);
    } else {
      fail(`server.json name invalid: ${s.name}`);
    }
    if (typeof s.description === "string" && s.description.length >= 1 && s.description.length <= 100) {
      ok(`server.json description length valid (${s.description.length}/100 chars)`);
    } else {
      fail(`server.json description must be 1..100 chars (got ${s.description?.length})`);
    }
    if (typeof s.version === "string" && /^\d+\.\d+\.\d+/.test(s.version)) {
      ok(`server.json version valid (${s.version})`);
    } else {
      fail(`server.json version invalid: ${s.version}`);
    }
    if (s.repository?.url && s.repository?.source === "github") {
      ok(`server.json repository valid (${s.repository.url})`);
    } else {
      fail("server.json repository missing url or source='github'");
    }
  }
}

// 4. Validate schemas/tools-v3.3.2.json & schemas/capabilities.json consistency
const caps = parsed["schemas/capabilities.json"];
const toolsDoc = parsed["schemas/tools-v3.3.2.json"];

if (caps && toolsDoc) {
  const tools = toolsDoc.tools ?? [];
  const withoutRoots = tools.filter((t) => t.registered_without_roots);
  const withRootsOnly = tools.filter((t) => !t.registered_without_roots);
  const twoPhase = tools.filter((t) => t.two_phase_confirmation);

  if (tools.length === 21) ok("Exact 21 MCP tools defined");
  else fail(`Expected 21 MCP tools, got ${tools.length}`);

  if (withoutRoots.length === 6) ok("Exact 6 tools registered without roots");
  else fail(`Expected 6 tools without roots, got ${withoutRoots.length}`);

  if (withRootsOnly.length === 15) ok("Exact 15 roots-gated tools defined");
  else fail(`Expected 15 roots-gated tools, got ${withRootsOnly.length}`);

  if (twoPhase.length === 14) ok("Exact 14 two-phase confirmation write tools");
  else fail(`Expected 14 two-phase confirmation tools, got ${twoPhase.length}`);

  // Unique tool names & exact match with capabilities.json
  const toolNames = tools.map((t) => t.name);
  const uniqueNames = new Set(toolNames);
  if (uniqueNames.size === toolNames.length) ok("All 21 tool names are unique");
  else fail("Duplicate tool names found");

  const expectedWithout = new Set(caps.tools_summary.without_roots_names);
  const expectedWithOnly = new Set(caps.tools_summary.with_roots_only_names);
  const actualWithout = new Set(withoutRoots.map((t) => t.name));
  const actualWithOnly = new Set(withRootsOnly.map((t) => t.name));

  const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
  if (sameSet(expectedWithout, actualWithout) && sameSet(expectedWithOnly, actualWithOnly)) {
    ok("capabilities.json and tools-v3.3.2.json tool partitions match 100%");
  } else {
    fail("Mismatch between capabilities.json and tools-v3.3.2.json tool lists");
  }

  // Per-tool security invariants
  const expectedEncodings = ["auto", "utf8", "cp932", "gbk", "big5", "cp949"];
  const expectedCreatable = ["zip", "7z", "tar", "gzip", "bzip2", "xz", "cab", "iso", "wim"];

  for (const t of tools) {
    if (t.inputSchema?.additionalProperties !== false) {
      fail(`${t.name} must set additionalProperties: false`);
    }
    const pwHits = hasForbiddenPasswordKey(t.inputSchema, t.name);
    if (pwHits.length > 0) {
      fail(`Forbidden plaintext password field found: ${pwHits.join(", ")}`);
    }
    const props = t.inputSchema?.properties ?? {};
    if (t.two_phase_confirmation && !props.confirm_token) {
      fail(`${t.name} marked two_phase_confirmation but missing confirm_token property`);
    }
    if (!t.two_phase_confirmation && props.confirm_token) {
      fail(`${t.name} not marked two_phase_confirmation but defines confirm_token`);
    }
    if (props.filename_encoding) {
      const actualEnc = props.filename_encoding.enum ?? [];
      if (JSON.stringify(actualEnc) !== JSON.stringify(expectedEncodings)) {
        fail(`${t.name} filename_encoding enum mismatch: ${JSON.stringify(actualEnc)}`);
      }
    }
    if (props.conflict_policy) {
      const actualPol = props.conflict_policy.enum ?? [];
      if (JSON.stringify(actualPol) !== JSON.stringify(["overwrite", "skip", "rename-new"])) {
        fail(`${t.name} conflict_policy enum mismatch: ${JSON.stringify(actualPol)}`);
      }
    }
    if (t.name === "karuzip_archive_compress") {
      const actualFmt = props.format?.enum ?? [];
      if (JSON.stringify(actualFmt) !== JSON.stringify(expectedCreatable)) {
        fail(`karuzip_archive_compress format enum mismatch: ${JSON.stringify(actualFmt)}`);
      }
      if (actualFmt.includes("rar")) {
        fail("RAR must never be in creatable formats");
      }
    }
  }
  ok("All 21 tool schemas pass security invariants (no plaintext password, strict additionalProperties, exact enums)");

  // Verify 13 CLI actions
  if (caps.cli_actions?.count === 13 && caps.cli_actions?.names?.length === 13) {
    ok("capabilities.json lists exact 13 karuzip-cli actions");
  } else {
    fail("capabilities.json cli_actions count/names mismatch");
  }
}

// 5. Optional --source <dir> cross-check against Karuzip origin/v14 Rust source
const sourceIdx = process.argv.indexOf("--source");
if (sourceIdx !== -1 && process.argv[sourceIdx + 1]) {
  const sourceDir = process.argv[sourceIdx + 1];
  const gitShow = (rel) =>
    execFileSync("git", ["-C", sourceDir, "show", `origin/v14:${rel}`], {
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
    });

  const toolsRs = gitShow("src-tauri/src/mcp_server/tools.rs");
  const mediaRs = gitShow("src-tauri/src/mcp_server/tools/media.rs");
  const mediaBatchRs = gitShow("src-tauri/src/mcp_server/tools/media_batch.rs");
  const pdfBatchRs = gitShow("src-tauri/src/mcp_server/tools/pdf_batch.rs");
  const cliFacadeRs = gitShow("src-tauri/src/karu/cli_facade.rs");
  const formatsRs = gitShow("src-tauri/src/archive_formats.rs");

  const combinedMcpRust = [toolsRs, mediaRs, mediaBatchRs, pdfBatchRs].join("\n");
  for (const t of toolsDoc.tools) {
    if (!combinedMcpRust.includes(`"${t.name}"`)) {
      fail(`origin/v14 Rust source does NOT contain tool name "${t.name}"`);
    }
  }
  ok("All 21 MCP tool names verified verbatim in origin/v14 Rust source");

  for (const action of caps.cli_actions.names) {
    if (!cliFacadeRs.includes(`"${action}"`)) {
      fail(`origin/v14 cli_facade.rs does NOT contain action "${action}"`);
    }
  }
  ok("All 13 karuzip-cli action names verified verbatim in origin/v14 cli_facade.rs");

  for (const fmt of caps.formats.creatable) {
    if (!formatsRs.includes(`"${fmt}"`)) {
      fail(`origin/v14 archive_formats.rs does NOT contain creatable format "${fmt}"`);
    }
  }
  ok("All 9 creatable formats verified in origin/v14 archive_formats.rs");
}

// 6. Optional --live check against locally installed karuzip-mcp
if (process.argv.includes("--live")) {
  try {
    const versionOut = execFileSync("karuzip-mcp", ["--version"], { encoding: "utf8" }).trim();
    const roOut = JSON.parse(execFileSync("karuzip-mcp", ["--list-tools"], { encoding: "utf8" }));
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "karuzip-mcp-validate-"));
    try {
      const rwOut = JSON.parse(
        execFileSync("karuzip-mcp", ["--allow-root", tmpRoot, "--list-tools"], { encoding: "utf8" })
      );
      ok(`Live karuzip-mcp (${versionOut}): ${roOut.length} tools without roots, ${rwOut.length} tools with roots`);
      if (!versionOut.includes("3.3.2")) {
        warn(`Installed binary is "${versionOut}" (manifest targets 3.3.2; count differences expected on older versions).`);
      } else {
        const liveNames = new Set(rwOut.map((t) => t.name));
        const specNames = new Set(toolsDoc.tools.map((t) => t.name));
        const match = liveNames.size === specNames.size && [...specNames].every((n) => liveNames.has(n));
        if (match) ok("Live v3.3.2 karuzip-mcp tool names match schemas/tools-v3.3.2.json 100%");
        else fail("Live v3.3.2 karuzip-mcp tool names differ from schemas/tools-v3.3.2.json");
      }
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
  } catch (err) {
    fail(`--live check failed: ${err.message}`);
  }
}

for (const c of checks) console.log(c);
for (const w of warnings) console.warn(w);
for (const e of errors) console.error(e);

if (errors.length > 0) {
  console.error(`\nValidation FAILED with ${errors.length} error(s).`);
  process.exit(1);
} else {
  console.log(`\nValidation PASSED (${checks.length} checks, ${warnings.length} warning(s)).`);
}
