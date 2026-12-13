---
name: codex-collab
description: >-
  Cross-platform (macOS, Linux, Windows) adaptive collaboration with the local
  OpenAI Codex CLI (`codex`) via a zero-dependency Node.js runner (`codex_run.mjs`).
  Small or local edits are handled directly by Antigravity without invoking Codex;
  medium/multi-file work defaults to `gemini-work` (Antigravity builds/verifies,
  Codex plans/reviews read-only on demand); only heavy, well-scoped algorithmic,
  concurrency, or independent backend slices delegate coding to `codex-work`
  (`subagent` with `--scope`). Supports `--role` (`plan`, `supervisor`,
  `review`, `subagent`), `--model`, `--effort`, `--prompt-file`, and severity
  grading (`[BLOCKER]` vs `[NIT/OPTIONAL]`). Prefer Simplified Chinese for
  collaboration prompts and reports.
---

# Codex 双向自适应协作技能 (`codex-collab`)

触发 `codex-collab` **不等于无脑把代码外包给 Codex**。先评估任务复杂度与改动半径，再按分层路由决策；**双方下发任务书、思考说明、评审意见与总结汇报默认均使用简体中文**（代码标识符、文件路径、终端命令与 `[BLOCKER]`/`[NIT/OPTIONAL]`/`PASS`/`NEEDS_REVISION` 标记保留原文）。

---

## 跨平台统一入口（macOS / Linux / Windows）

底层执行器 [codex_run.mjs](./scripts/codex_run.mjs) 基于 **零依赖 Node.js（>= 18）** 编写，通过 stdin 传递长提示词（彻底规避 Windows 命令行长度限制与引号转义问题），不再依赖 `bash` 或 `python3`：

| 操作系统 | 推荐调用方式（`<CODEX_RUN>`） | 快捷封装（可选） |
| :--- | :--- | :--- |
| **macOS / Linux** | `node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs` | `./scripts/codex_run.sh` |
| **Windows (PowerShell)** | `node "$env:USERPROFILE\.gemini\config\plugins\codex-collab\skills\codex-collab\scripts\codex_run.mjs"` | `.\scripts\codex_run.ps1` |
| **Windows (CMD)** | `node "%USERPROFILE%\.gemini\config\plugins\codex-collab\skills\codex-collab\scripts\codex_run.mjs"` | `.\scripts\codex_run.cmd` |

> **跨平台提示**：
> - 若任务提示词包含多行文本、反引号或复杂标点（尤其在 Windows PowerShell / CMD 下），优先将其写入临时文件后通过 `--prompt-file <file>` 传入，或通过管道 stdin 传入。
> - 首次使用或排查环境时，可执行 `node <path>/codex_run.mjs --doctor` 检查 OS、Node 版本、Codex CLI 路径与日志位置。
> - 路径分隔符按当前系统惯例传递；`--scope` 统一使用相对仓库根目录的逗号分隔路径（如 `"src/auth.py,tests/test_auth.py"`）。

---

## 自适应任务分流（先评估，再决定是否调用 Codex）

| 级别 | 判定特征（文件数 / 复杂度 / 风险） | 执行策略 | Codex 参与方式 |
| :--- | :--- | :--- | :--- |
| **L0 · 本地直做**<br>*(小改动默认)* | ≤ 2 个文件或 ~50 行以内的局部修改；样式/文案/配置/导入/类型修复；小 Bug、简单脚本或常规重构 | **Antigravity 直接写、测、交付** | **不调用 `codex_run.mjs`**（除非用户针对当前具体改动明确点名让 Codex 写或审） |
| **L1 · 轻量协作**<br>*(中等任务)* | 2–5 个文件、常规功能/UI/交互/CRUD，方案明确、风险可控 | **Antigravity 主写并自测** | 仅在关键边界/分歧时用 `--role plan --effort medium` 咨询一次；或仅在涉及核心逻辑/状态/安全时跑一次只读终审；纯 UI/低风险改完直接交付 |
| **L2 · 深度 `gemini-work`**<br>*(复杂主建默认)* | 跨模块新特性、多文件架构改造、前端/3D/全栈交付、需浏览器实测或 `swarm`/`teamwork` 并行 | **Antigravity 主建与实测** | 开工前 `plan`（`high`）定最小清单与契约，完工后 `supervisor`/`review` 做 Blocker-Only 终审 |
| **L3 · 精准 `codex-work`**<br>*(重型核心切片外包)* | 高密度算法/数据结构/底层协议、棘手并发或状态机 Bug、边界清晰的大块独立后端/测试重构，或用户明确外包特定重切片 | **混合拆分**：Codex 写核心切片，Antigravity 负责外围接线、审计与联调 | 仅将核心切片通过 `--workflow codex-work --scope <paths>` 交给 Codex `subagent` |

### 硬性克制规则（「不要什么小代码都让 Codex 写」）

1. **小代码禁止派给 Codex**：即便会话由 `/codex-collab` 开启或用户泛称「用 codex 协作 / codex-work」，小改动、样板代码、UI/CSS 微调、配置/文案/拼写/导入修复、探索性试改必须由 Antigravity 本地直做，避免无谓的启动与上下文加载开销。
2. **显式点名例外**：仅当用户针对当前具体改动明确要求「这段让 Codex 写/审」时，才绕过 L0 阈值。
3. **混合拆分与就地收尾**：即便在 `codex-work` 下，也只把边界清晰、改动厚重的核心切片外包给 Codex；外围胶水代码、路由/UI 接线、配置微调，以及 Codex 返回后的小瑕疵（漏 import、拼写/小类型错、格式问题）由 Antigravity 直接本地修掉，仅在核心逻辑或架构方向出错时才用 `--session <id>` 让 Codex 返修。
4. **动态 `--effort` 与跳过非必要阶段**：不机械走「`plan` → 写 → `supervisor`」三步曲；方案明确跳过 `plan`，低风险改动跳过终审；简单方案确认或小范围 Diff 复核可传 `--effort medium`（或 `low`）提速，高风险/复杂架构保留 `high` 或 `xhigh`。

---

## 预设协作模式（L2 / L3）

| 预设模式（对话关键词 / `--workflow`） | 谁写代码 | 谁规划与验收 | 适用场景 |
| :--- | :--- | :--- | :--- |
| **`gemini-work`** *(别名 `geminiwork`，协作默认)* | **Antigravity (Gemini / Swarm / Browser)** | **Codex**（按需 `plan` + `supervisor`/`review`，只读把关） | L1/L2：前端/3D/UI、多模块开发、需浏览器实测、结果导向快速交付 |
| **`codex-work`** *(别名 `codexwork`)* | **Codex**（仅限有界重切片，`--scope` + `--effort medium`） | **Antigravity**（定范围、写外围胶水、查 Git diff 越界、联调与收尾） | L3：复杂算法、底层/并发 Bug 修复、独立厚重模块或把重编码移出 Gemini |

> 如本地安装了反向技能 `~/.codex/skills/agy-collab/SKILL.md`，亦可由 Codex 反向调度 Antigravity。

### 模式一：`gemini-work`（Gemini 主建，Codex 按需只读把关）

1. **Plan-First 门控（仅 L2 复杂架构 / 跨模块任务启用；L1 方案明确可跳过或用 `--effort medium`）**：
   ```bash
   node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
     --role plan \
     --cd <repo_dir> \
     "请用中文给出最小修改文件清单、共享接口/坐标系契约及验证命令。"
   ```
2. **Antigravity 主建与自测**：剪掉过度防御设计后，由 Antigravity（单代理或 `swarm`/`teamwork`）实现并完成测试/浏览器核验。
3. **Blocker-Only 终审（仅 L2 或涉及核心逻辑/状态/安全时启用；纯 UI/低风险改完直接交付）**：
   ```bash
   node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
     --workflow gemini-work \
     --cd <repo_dir> \
     "请只读检查当前实现与改动是否存在逻辑错误、并发隐患或接口违约，仅按 [BLOCKER]/[NIT/OPTIONAL] 分级。"
   ```
   （也可使用 `--role review --uncommitted` 对未提交改动做原生 Diff 审查。）
   仅修复 `[BLOCKER]` 问题，忽略 `[NIT/OPTIONAL]` 过度防御建议。

### 模式二：`codex-work`（Codex 写重核心切片，Gemini 接线联调与就地收尾）

1. **下发高价值有界核心切片**（拒绝派发小修小补；`--workflow codex-work` 自动映射 `--role subagent`，`workspace-write`、`--effort medium`、执行克制护栏与运行后 Git 检查）：
   ```bash
   node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
     --workflow codex-work \
     --require-clean \
     --scope "src/auth.py,tests/test_auth.py" \
     --cd <repo_dir> \
     "修复 refresh_token() 的竞态问题并运行 pytest tests/test_auth.py，禁止顺手重构无关文件。"
   ```
   *(Windows PowerShell 可将长中文指令先写入临时文件并用 `--prompt-file <path>` 传入。)*
2. **范围审计、外围接线与就地收尾**：检查运行后输出的 `git status --short --untracked-files=all` / `git diff --stat` 确认未越界；外围胶水代码、UI/配置接线及小瑕疵由 Antigravity 直接本地补齐并完成联调或浏览器验证；仅当核心逻辑或架构方向出错时，才传 `--session <session_id>` 让原 Codex 会话返修。

---

## 护栏与参数约定

1. **默认中文交流**：给 Codex 的任务提示词应直接用简体中文撰写（除非项目或用户要求英文），让侧边栏 **Codex Collab** 面板里的任务与动作流直观易读。
2. **认证与安全边界**：若报认证错误请先跑 `codex login status`；若触发安全策略拒绝，禁止绕过或转包规避，应核实触发原因并向用户确认范围或中止汇报。
3. **防递归熔断**：[codex_run.mjs](./scripts/codex_run.mjs) 通过 `CODEX_AGY_COLLAB_DEPTH`（默认上限 `2`）阻断嵌套死循环。
4. **默认只读与模型/强度覆盖**：
   - 未显式传 `--workflow` 或 `--role` 时默认使用只读 `supervisor`（让 Codex 写代码必须显式传 `--workflow codex-work` 或 `--role subagent`）。
   - `--model <model>` 可显式覆盖 Codex 模型；未指定时自动沿用本地 Codex 默认模型，并在运行后于侧边栏自动解析展示实际模型名。
   - `--effort <low|medium|high|xhigh>`：`subagent`（`codex-work`）默认 `medium`；`plan`/`supervisor`（`gemini-work`）/`review` 默认 `high`。
   - 显式 `--role` 覆盖 `--workflow` 默认角色；`--sandbox` 覆盖默认沙箱；`--no-restraint` 放开反冗余限制（若设置了 `--scope` 仍保留范围提示）。
5. **长任务等待**：执行非琐碎任务时设置合适的 `NotificationTimeoutSeconds` 并被动等待通知，勿循环轮询。
6. **跨平台二进制自动发现**：当 `PATH` 中未找到 `codex` 时，[codex_run.mjs](./scripts/codex_run.mjs) 自动探测各平台常见位置：
   - **macOS**：`Codex.app` / `ChatGPT.app` 内置 CLI、Homebrew (`/opt/homebrew/bin/codex`)、`/usr/local/bin`、`~/.local/bin`、`~/.volta/bin`、`~/.cargo/bin`
   - **Linux**：`~/.local/bin`、`~/.npm-global/bin`、`~/.volta/bin`、`~/.local/share/pnpm`、`~/.cargo/bin`、`/usr/local/bin`、`/usr/bin`、`/snap/bin`
   - **Windows**：`%APPDATA%\npm\codex.cmd`、桌面应用内置 `codex.exe`、WinGet、pnpm、Scoop、`~/.volta/bin`、`~/.cargo/bin`（自动解包 `.cmd` shim 直接用 Node 运行，无 `cmd.exe` 转义风险）
   - 任意平台均可通过环境变量 `CODEX_BIN=/path/to/codex` 显式覆盖。

## 参考

更多自适应路由示例、Windows PowerShell 用法与 `agy-collab` 联动配方见 [patterns.md](./references/patterns.md)。
