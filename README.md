<div align="center">

<img src="./assets/logo.svg" width="84" height="84" alt="Codex Collab Logo" />

<h1>Codex Collab</h1>

<p>
  <strong>Adaptive Antigravity ↔ OpenAI Codex CLI collaboration plugin with a zero-label Bento live monitor.</strong>
</p>

<p>
  <a href="./README.md"><strong>English</strong></a> ·
  <a href="./README.zh-CN.md">简体中文</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Antigravity-Plugin-2563EB?style=flat-square&logo=google&logoColor=white" alt="Antigravity Plugin" />
  <img src="https://img.shields.io/badge/OpenAI-Codex_CLI-10B981?style=flat-square&logo=openai&logoColor=white" alt="OpenAI Codex CLI" />
  <img src="https://img.shields.io/badge/Platform-macOS_%7C_Linux_%7C_Windows-18181B?style=flat-square" alt="Cross Platform" />
  <img src="https://img.shields.io/badge/Node.js-%3E%3D18_(Zero_Deps)-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js >= 18" />
  <img src="https://img.shields.io/badge/License-MIT-7C3AED?style=flat-square" alt="MIT License" />
</p>

<p>
  <a href="#-why-codex-collab">Philosophy</a> ·
  <a href="#-adaptive-routing-l0l3">Adaptive Routing</a> ·
  <a href="#-bento-live-monitor">Bento Monitor</a> ·
  <a href="#-quick-start">Quick Start</a> ·
  <a href="#-cli--workflows">CLI Reference</a>
</p>

<br />

<img src="./assets/bento-preview.svg" width="100%" alt="Codex Collab Bento Live Monitor Preview" />

</div>

---

## ✨ Why Codex Collab?

Most multi-agent bridges blindly outsource every trivial edit to an external CLI—wasting startup latency, burning tokens, and scattering context. **Codex Collab** treats **Antigravity (Gemini)** and **OpenAI Codex CLI** as complementary specialists governed by strict **L0–L3 adaptive routing**, **severity-graded review (`[BLOCKER]` vs `[NIT/OPTIONAL]`)**, and **bounded file scopes**.

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🧭 Adaptive L0–L3 Triage</h3>
      Small fixes stay local in Antigravity (<code>L0</code>). Medium/complex builds default to <code>gemini-work</code> with read-only Codex planning &amp; blocker review (<code>L1–L2</code>). Only heavy, bounded core slices delegate to <code>codex-work</code> (<code>L3</code>).
    </td>
    <td width="50%" valign="top">
      <h3>🎨 Zero-Label Bento Sidecar</h3>
      A tactile Apple/Linear-inspired <strong>Bento Grid</strong> live monitor where <em>layout expresses function</em>—ring gauges, 4-tier ascending reasoning effort bars, auto-resolved model chips, proportional op bars, and icon segmented controls.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🌍 True Cross-Platform Runner</h3>
      Powered by a single <strong>zero-dependency Node.js (<code>codex_run.mjs</code>)</strong> engine. Runs natively on <strong>macOS, Linux, and Windows</strong>—pipes prompts over stdin to bypass Windows 8KB CLI limits and quote mangling.
    </td>
    <td width="50%" valign="top">
      <h3>🛡️ Built-in Guardrails</h3>
      Read-only by default, strict <code>--scope</code> &amp; <code>--require-clean</code> Git diff audits, anti-bloat restraint prompts, recursion circuit breaker (<code>CODEX_AGY_COLLAB_DEPTH</code>), and desktop/global binary auto-discovery.
    </td>
  </tr>
</table>

---

## 🧭 Adaptive Routing (L0–L3)

```mermaid
flowchart LR
    T(["Incoming Task (/codex-collab)"]) --> E{"Assess Scope & Complexity"}
    E -->|"L0 · ≤2 files / ~50 LoC"| A0["Antigravity Local Build<br/>No Codex Call"]
    E -->|"L1 · 2–5 files, clear spec"| A1["Antigravity Build<br/>Optional medium plan / review"]
    E -->|"L2 · Cross-module / UI / Full-stack"| A2["gemini-work<br/>Codex plan → AGY build → Blocker review"]
    E -->|"L3 · Heavy algo / concurrency slice"| A3["codex-work<br/>Codex subagent (--scope) → AGY wire & verify"]

    style T fill:#181c23,stroke:#60a5fa,color:#eceff4
    style A0 fill:#14261d,stroke:#34d399,color:#eceff4
    style A1 fill:#172234,stroke:#60a5fa,color:#eceff4
    style A2 fill:#261f12,stroke:#fbbf24,color:#eceff4
    style A3 fill:#221833,stroke:#a78bfa,color:#eceff4
```

| Tier | Trigger Profile | Who Writes Code | Codex Role & Effort |
| :--- | :--- | :--- | :--- |
| **L0 · Local Direct** | ≤ 2 files or ~50 LoC; CSS/copy/config/import/type/small bug fixes | **Antigravity** | **Skipped** (unless explicitly requested) |
| **L1 · Light Collab** | 2–5 files; standard UI/CRUD/feature with clear spec | **Antigravity** | Optional `--role plan --effort medium` or read-only final check |
| **L2 · `gemini-work`** | Cross-module features, refactors, full-stack/3D, browser QA, `swarm` | **Antigravity** | Read-only `plan` (`high`) → Blocker-only `supervisor`/`review` |
| **L3 · `codex-work`** | Dense algorithms, tricky concurrency/state machines, isolated backend slices | **Codex** (core slice) + **Antigravity** (glue & polish) | Bounded `subagent` (`--scope`, `--effort medium`, post-run Git audit) |

> [!IMPORTANT]
> **Blocker-Only Review Policy:** Codex supervisors strictly grade findings as `[BLOCKER]` or `[NIT/OPTIONAL]`. `Verdict: NEEDS_REVISION` is emitted **only** when at least one `[BLOCKER]` exists—eliminating endless over-defensive review loops.

---

## 🎨 Bento Live Monitor

The bundled Antigravity auxiliary sidecar (`sidecars/collab_board`) tracks every collaboration run in real time with **zero descriptive text labels**—communicating state purely through Bento geometry, iconography, and color semantics:

| Bento Tile / Control | Visual Grammar | What It Expresses |
| :--- | :--- | :--- |
| **Hero Ring & Flow** | Circular progress gauge + large `tabular-nums` clock + workflow pills | Live run status (spinning / `PASS` / `REV` / `ERR`), elapsed duration, direction (`Gemini → Codex`), workflow & role |
| **Model & Effort Tile** | Ambient tier glow + chip glyph + resolved model name + **4-step ascending bars** | Auto-resolved Codex model (e.g. `gpt-6.3-astra`) + visual reasoning intensity (`1/4` Sky `low` · `2/4` Emerald `medium` · `3/4` Amber `high` · `4/4` Violet `xhigh`) |
| **Ops Ratio Tile** | `>_` exec count (with `!n` fail pip) + `✦` thought count + proportional bar | Execution cadence and command pass/fail balance |
| **Token Magnitude Tile** | Stacked layers glyph + formatted count + log-scaled gradient bar | Live / total token usage at a glance |
| **Sandbox & Diff Tile** | Lock (green) / Edit (amber) / Shield-Alert (red) + `±N` diff pill + OS pill | Active sandbox posture (`read-only` / `workspace-write` / `full-access`) & changed file count |
| **Quote Rail & Stream** | Left accent rail + collapsible prompt + segmented `[Timeline \| Raw]` pill | Task prompt, `--scope` target chip, click-to-copy session hash, step-by-step terminal trace, and copyable final output |

---

## 🚀 Quick Start

### Prerequisites

- **Antigravity** (IDE / CLI with Plugin & Sidecar support)
- **Node.js >= 18** (`node -v`) — zero npm packages required
- **OpenAI Codex CLI** (`npm i -g @openai/codex` or Codex / ChatGPT Desktop built-in CLI, authenticated via `codex login`)

### Install

<details open>
<summary><strong>macOS / Linux</strong></summary>

```bash
git clone https://github.com/star-plucking/codex-collab.git \
  ~/.gemini/config/plugins/codex-collab

# Verify environment & Codex binary auto-discovery
node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs --doctor
```

</details>

<details>
<summary><strong>Windows (PowerShell)</strong></summary>

```powershell
git clone https://github.com/star-plucking/codex-collab.git `
  "$env:USERPROFILE\.gemini\config\plugins\codex-collab"

# Verify environment & Codex binary auto-discovery
node "$env:USERPROFILE\.gemini\config\plugins\codex-collab\skills\codex-collab\scripts\codex_run.mjs" --doctor
```

</details>

Restart or refresh plugins in Antigravity, open the **Codex Collab** sidecar pane, and invoke `/codex-collab` in any conversation!

---

## ⚡ CLI & Workflows

### In Antigravity Chat

```text
/codex-collab Use gemini-work to design and implement a sliding-window rate limiter, then run a blocker-only review.
/codex-collab Use codex-work to delegate src/limiter.py and tests/test_limiter.py to Codex with --effort high.
/codex-collab Review my uncommitted git diff using Codex (--role review --uncommitted).
```

### Direct Cross-Platform Runner

```bash
# 1. Read-only architectural plan (high effort)
node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
  --role plan --cd /path/to/repo \
  "List minimal files, interface contracts, and targeted tests for rate limiting."

# 2. Blocker-only supervisor review (gemini-work default)
node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
  --workflow gemini-work --cd /path/to/repo \
  "Audit uncommitted changes for logic bugs, concurrency races, or contract breaks."

# 3. Native uncommitted Git diff review
node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
  --role review --uncommitted --cd /path/to/repo

# 4. Bounded core-slice delegation (codex-work)
node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
  --workflow codex-work --require-clean \
  --scope "src/limiter.py,tests/test_limiter.py" \
  --model gpt-5.4 --effort high \
  --cd /path/to/repo \
  "Implement sliding-window limiter and run pytest tests/test_limiter.py."
```

> [!TIP]
> **Windows Multiline Prompts:** Pass `--prompt-file path\to\prompt.txt` (or pipe via stdin) to avoid PowerShell/CMD escaping quirks completely. Convenience shims (`codex_run.sh`, `codex_run.ps1`, `codex_run.cmd`) are also included alongside `codex_run.mjs`.

<details>
<summary><strong>Full CLI Options & Environment Variables</strong></summary>

| Flag | Default | Description |
| :--- | :--- | :--- |
| `--workflow <gemini-work\|codex-work>` | — | Preset workflow (`gemini-work` → `supervisor`, `codex-work` → `subagent`) |
| `--role <subagent\|plan\|supervisor\|review>` | `supervisor` | Explicit collaboration role (overrides `--workflow`) |
| `--model <model>` | Codex default | Override Codex model (auto-resolved from CLI header in UI) |
| `--effort <low\|medium\|high\|xhigh>` | `medium` (`subagent`) / `high` (others) | Reasoning effort tier |
| `--sandbox <read-only\|workspace-write\|danger-full-access>` | `workspace-write` (`subagent`) / `read-only` (others) | Execution sandbox policy |
| `--scope <paths>` | — | Comma-separated allowed edit paths for `subagent` |
| `--require-clean` | `false` | Abort `subagent` run if Git working tree is dirty |
| `--no-restraint` | `false` | Disable anti-bloat restraint instructions (keeps `--scope`) |
| `--session <id>` | — | Resume an existing Codex session ID |
| `--ephemeral` | `false` | Do not persist Codex session on disk |
| `--prompt-file <file>` | — | Read UTF-8 prompt from file |
| `--uncommitted` / `--base <branch>` / `--commit <sha>` | — | Native `--role review` Git targets |
| `--output <file>` / `--json` / `--no-diff-stat` | — | Output file, raw JSONL streaming, suppress post-run diff stat |
| `--doctor` | — | Print OS, Node version, resolved `codex` binary, and telemetry paths |

| Env Variable | Default | Purpose |
| :--- | :--- | :--- |
| `CODEX_BIN` | Auto-discovered | Explicit path to `codex` executable |
| `CODEX_COLLAB_NODE` | `node` | Override Node.js binary used by shell shims |
| `CODEX_AGY_MAX_DEPTH` | `2` | Recursion circuit breaker max depth |
| `CODEX_AGY_TELEMETRY_LOG` | `~/.gemini/codex-collab-events.jsonl` | Shared telemetry JSONL path |
| `CODEX_AGY_LOG_DIR` | `~/.gemini/codex-collab-logs` | Per-run stdout/stderr log directory (auto-pruned to 80 files) |
| `CODEX_AGY_NO_TELEMETRY` | `0` | Set to `1` to disable local telemetry logging |

</details>

---

## 📦 Project Structure

```text
codex-collab/
├── plugin.json                                   # Antigravity plugin manifest
├── assets/
│   ├── logo.svg                                  # Plugin vector mark
│   └── bento-preview.svg                         # Bento dashboard showcase
├── sidecars/collab_board/
│   ├── sidecar.json                              # Cross-platform Node sidecar manifest
│   ├── package.json                              # ESM module metadata
│   ├── main.mjs                                  # Fast head/tail log parser & state API
│   └── index.html                                # Zero-label Bento live UI (Light & Dark)
└── skills/codex-collab/
    ├── SKILL.md                                  # Adaptive L0–L3 routing skill instructions
    ├── references/patterns.md                    # Multi-OS & workflow recipes
    └── scripts/
        ├── codex_run.mjs                         # Zero-dependency cross-platform runner
        ├── codex_run.sh                          # POSIX convenience shim (macOS / Linux)
        ├── codex_run.ps1                         # PowerShell convenience shim (Windows)
        └── codex_run.cmd                         # CMD convenience shim (Windows)
```

---

## 📄 License

Released under the [MIT License](./LICENSE). Contributions, issues, and feature requests are welcome!
