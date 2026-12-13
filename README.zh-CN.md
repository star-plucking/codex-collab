<div align="center">

<img src="./assets/logo.svg" width="84" height="84" alt="Codex Collab Logo" />

<h1>Codex Collab</h1>

<p>
  <strong>Antigravity ↔ OpenAI Codex CLI 跨平台自适应协作插件 · Bento 实时监控台</strong>
</p>

<p>
  <a href="./README.md">English</a> ·
  <a href="./README.zh-CN.md"><strong>简体中文</strong></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Antigravity-Plugin-2563EB?style=flat-square&logo=google&logoColor=white" alt="Antigravity Plugin" />
  <img src="https://img.shields.io/badge/OpenAI-Codex_CLI-10B981?style=flat-square&logo=openai&logoColor=white" alt="OpenAI Codex CLI" />
  <img src="https://img.shields.io/badge/Platform-macOS_%7C_Linux_%7C_Windows-18181B?style=flat-square" alt="Cross Platform" />
  <img src="https://img.shields.io/badge/Node.js-%3E%3D18_(零依赖)-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js >= 18" />
  <img src="https://img.shields.io/badge/License-MIT-7C3AED?style=flat-square" alt="MIT License" />
</p>

<p>
  <a href="#-设计理念">设计理念</a> ·
  <a href="#-自适应分层路由l0l3">自适应路由</a> ·
  <a href="#-bento-实时监控台">Bento 面板</a> ·
  <a href="#-快速开始">快速开始</a> ·
  <a href="#-使用方式与参数">CLI 参数</a>
</p>

<br />

<img src="./assets/bento-preview.svg" width="100%" alt="Codex Collab Bento 实时监控台预览" />

</div>

---

## ✨ 设计理念

普通多 Agent 桥接往往不管任务大小一律外包给外部 CLI，既拖慢响应、浪费 Token，又割裂上下文。**Codex Collab** 让 **Antigravity (Gemini)** 与 **OpenAI Codex CLI** 各司其职——遵循 **L0–L3 自适应分流**、**Blocker-Only 分级终审** 与 **严格文件边界 (`--scope`)**，小改动本地秒改，硬骨头精准外包。

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🧭 L0–L3 自适应克制路由</h3>
      小改动直接由 Antigravity 本地完成（<code>L0</code>）；中大型特性默认走 <code>gemini-work</code>，Codex 按需只读规划与终审（<code>L1–L2</code>）；仅将高密度算法、并发或独立核心切片交给 <code>codex-work</code>（<code>L3</code>）。
    </td>
    <td width="50%" valign="top">
      <h3>🎨 Bento 风格实时监控台</h3>
      内置侧边栏监控台采用 Apple / Linear 风格 <strong>Bento 网格</strong>，以环形仪表、<strong>四阶递进推理强度条</strong>、自动解析模型芯片、指令占比条与分段控件为核心视觉语言，辅以克制的极简微标签，兼顾美感与一目了然。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🌍 真跨平台零依赖执行器</h3>
      核心执行器 <code>codex_run.mjs</code> 基于纯 <strong>Node.js (&gt;= 18)</strong> 编写，无需 Python 或 Bash，原生通吃 <strong>macOS / Linux / Windows</strong>；通过 stdin 传入长提示词，彻底规避 Windows 命令行长度与转义陷阱。
    </td>
    <td width="50%" valign="top">
      <h3>🛡️ 安全边界与防递归熔断</h3>
      默认只读沙箱，写代码必须显式声明并配合 <code>--scope</code>、<code>--require-clean</code> 与运行后 Git Diff 核查；内置 <code>CODEX_AGY_COLLAB_DEPTH</code> 防嵌套死循环，并自动探测桌面版/全局 Codex CLI。
    </td>
  </tr>
</table>

---

## 🧭 自适应分层路由（L0–L3）

```mermaid
flowchart LR
    T(["触发 /codex-collab"]) --> E{"评估改动半径与复杂度"}
    E -->|"L0 · ≤2 文件 / ~50 行"| A0["Antigravity 本地直做<br/>不调用 Codex"]
    E -->|"L1 · 2–5 文件 / 方案明确"| A1["Antigravity 主写<br/>按需 medium 规划或终审"]
    E -->|"L2 · 跨模块 / UI / 全栈"| A2["gemini-work<br/>Codex 规划 → AGY 构建 → Blocker 终审"]
    E -->|"L3 · 高密度算法 / 并发切片"| A3["codex-work<br/>Codex 写核心 (--scope) → AGY 接线收尾"]

    style T fill:#181c23,stroke:#60a5fa,color:#eceff4
    style A0 fill:#14261d,stroke:#34d399,color:#eceff4
    style A1 fill:#172234,stroke:#60a5fa,color:#eceff4
    style A2 fill:#261f12,stroke:#fbbf24,color:#eceff4
    style A3 fill:#221833,stroke:#a78bfa,color:#eceff4
```

| 级别 | 判定特征 | 代码编写 | Codex 参与方式 |
| :--- | :--- | :--- | :--- |
| **L0 · 本地直做** | ≤ 2 个文件或 ~50 行以内；样式/文案/配置/导入/小 Bug | **Antigravity** | **不调用 Codex**（除非用户针对当前改动显式点名） |
| **L1 · 轻量协作** | 2–5 个文件常规功能/UI/CRUD，方案明确、风险可控 | **Antigravity** | 仅边界存疑时 `--role plan --effort medium`，或核心逻辑只读终审 |
| **L2 · `gemini-work`** | 跨模块新特性、架构改造、前端/3D/全栈、需浏览器实测或 `swarm` | **Antigravity** | 只读 `plan`（`high`）定契约 → Blocker-Only `supervisor`/`review` |
| **L3 · `codex-work`** | 复杂算法、并发/状态机 Bug、边界清晰的独立后端/测试重构 | **Codex**（核心切片）+ **Antigravity**（外围接线与收尾） | `--workflow codex-work --scope <paths>` 锁定范围 + 跑后 Git 检查 |

> [!IMPORTANT]
> **Blocker-Only 终审机制：** 监工评审严格区分 `[BLOCKER]` 与 `[NIT/OPTIONAL]`，仅当存在实质性 `[BLOCKER]` 时才输出 `Verdict: NEEDS_REVISION`，避免过度防御性建议导致无休止返修。

---

## 🎨 Bento 实时监控台

侧边栏监控面板（`sidecars/collab_board`）支持亮/暗双色主题自适应，**以空间布局、图标与视觉能量条为主导，辅以精简必要的微标签**，一眼扫完所有关键信息：

| Bento 卡片 / 控件 | 视觉表达方式 | 传达信息 |
| :--- | :--- | :--- |
| **主状态环卡** | 动态环形进度 + 大号等宽计时器 + 流向胶囊 | 运行中/通过(`PASS`)/返修(`REV`)/异常(`ERR`)、实时耗时、协作方向与角色 |
| **模型与推理强度卡** | 语义辉光背景 + 芯片图标 + 自动解析模型名 + **四阶递进能量柱** | 实时解析实际模型（如 `gpt-6.3-astra`）与推理强度（`1/4` 冰蓝 `low` · `2/4` 翠绿 `medium` · `3/4` 琥珀 `high` · `4/4` 极光紫 `xhigh`） |
| **指令与思考卡** | `>_` 指令数（含 `!n` 报错徽章）+ `✦` 思考数 + 比例进度条 | 命令执行密度、失败告警与思考/执行节奏 |
| **Token 消耗卡** | 堆叠图层图标 + 格式化用量 + 对数刻度渐变条 | 直观感知单次协作的 Token 量级 |
| **沙箱与改动卡** | 锁(绿) / 编辑(琥珀) / 警戒盾(红) + `±N` 文件数 + 系统徽章 | 沙箱写权限姿态（`read-only` / `workspace-write` / `full-access`）与 Git 改动文件数 |
| **提示词与动作流** | 左侧高亮引用竖条 + Bento 分段图标开关 `[时间线 \| 原始日志]` | 可折叠提示词、`--scope` 目标范围、一键复制 Session ID / 最终输出与逐条命令折叠抽屉 |

---

## 🚀 快速开始

### 环境要求

- **Antigravity**（支持插件与 Sidecar 面板）
- **Node.js >= 18**（零第三方 npm 依赖）
- **OpenAI Codex CLI**（通过 `npm i -g @openai/codex` 安装，或使用 Codex / ChatGPT 桌面版内置 CLI，并完成 `codex login` 登录）

### 安装插件

<details open>
<summary><strong>macOS / Linux</strong></summary>

```bash
git clone https://github.com/star-plucking/codex-collab.git \
  ~/.gemini/config/plugins/codex-collab

# 环境自检（检查 OS、Node 版本与 Codex CLI 自动探测结果）
node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs --doctor
```

</details>

<details>
<summary><strong>Windows (PowerShell)</strong></summary>

```powershell
git clone https://github.com/star-plucking/codex-collab.git `
  "$env:USERPROFILE\.gemini\config\plugins\codex-collab"

# 环境自检
node "$env:USERPROFILE\.gemini\config\plugins\codex-collab\skills\codex-collab\scripts\codex_run.mjs" --doctor
```

</details>

安装后在 Antigravity 中开启 **Codex Collab** 插件与右侧辅助面板，在任意对话输入 `/codex-collab` 即可自动实时追踪！

---

## ⚡ 使用方式与参数

### 在 Antigravity 对话中触发

```text
/codex-collab 用 gemini-work 模式先让 Codex 给出最小改造方案，再由你实现并做 Blocker 终审。
/codex-collab 用 codex-work 模式，把 src/limiter.py 和 tests/test_limiter.py 按 --scope 交给 Codex 实现。
/codex-collab 用 Codex 对当前未提交的 Git 改动做一次只读代码审查（--role review --uncommitted）。
```

### 跨平台 CLI 直接调用

```bash
# 1. 只读架构规划（high 推理强度）
node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
  --role plan --cd /path/to/repo \
  "请给出实现限流功能的最小修改文件清单、边界契约与验证命令。"

# 2. Blocker-Only 监工终审（gemini-work 默认）
node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
  --workflow gemini-work --cd /path/to/repo \
  "请只读检查当前实现是否存在逻辑错误、并发隐患或接口违约。"

# 3. 原生未提交 Git Diff 审查
node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
  --role review --uncommitted --cd /path/to/repo

# 4. 重型核心切片精准外包（codex-work）
node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
  --workflow codex-work --require-clean \
  --scope "src/limiter.py,tests/test_limiter.py" \
  --model gpt-5.4 --effort high \
  --cd /path/to/repo \
  "实现滑动窗口并发限流并运行 pytest tests/test_limiter.py。"
```

> [!TIP]
> **Windows 多行中文提示词最佳实践：** 将长提示词写入 UTF-8 临时文件，使用 `--prompt-file path\to\prompt.txt` 传入即可彻底避免 PowerShell/CMD 引号转义问题。插件同时附带 `codex_run.sh`、`codex_run.ps1`、`codex_run.cmd` 快捷封装脚本。

<details>
<summary><strong>完整参数与环境变量清单</strong></summary>

| 参数 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `--workflow <gemini-work\|codex-work>` | — | 预设协作流（`gemini-work` → `supervisor`，`codex-work` → `subagent`） |
| `--role <subagent\|plan\|supervisor\|review>` | `supervisor` | 协作角色（覆盖 `--workflow` 默认角色） |
| `--model <model>` | Codex 默认 | 显式指定 Codex 模型（未指定时侧边栏仍自动解析实际模型名） |
| `--effort <low\|medium\|high\|xhigh>` | `subagent` 为 `medium`，其余 `high` | 推理强度档位 |
| `--sandbox <read-only\|workspace-write\|danger-full-access>` | `subagent` 为 `workspace-write`，其余 `read-only` | 沙箱权限策略 |
| `--scope <paths>` | — | 允许 `subagent` 修改的文件/目录白名单（逗号分隔） |
| `--require-clean` | `false` | `subagent` 运行前要求 Git 工作区干净 |
| `--no-restraint` | `false` | 关闭反冗余克制护栏（保留 `--scope` 边界） |
| `--session <id>` | — | 续接已有 Codex 会话 ID |
| `--ephemeral` | `false` | 不持久化本次 Codex 会话 |
| `--prompt-file <file>` | — | 从 UTF-8 文件读取提示词 |
| `--uncommitted` / `--base <branch>` / `--commit <sha>` | — | 原生 `--role review` 的 Git 审查范围 |
| `--output <file>` / `--json` / `--no-diff-stat` | — | 保存最终输出 / JSONL 原始事件流 / 关闭跑后 diff 摘要 |
| `--doctor` | — | 输出 OS、Node 版本、Codex CLI 路径与日志位置诊断信息 |

| 环境变量 | 默认值 | 作用 |
| :--- | :--- | :--- |
| `CODEX_BIN` | 自动探测 | 手动指定 `codex` 可执行文件路径 |
| `CODEX_COLLAB_NODE` | `node` | 指定封装脚本使用的 Node.js 路径 |
| `CODEX_AGY_MAX_DEPTH` | `2` | 防递归调用最大嵌套深度 |
| `CODEX_AGY_TELEMETRY_LOG` | `~/.gemini/codex-collab-events.jsonl` | 遥测事件 JSONL 路径 |
| `CODEX_AGY_LOG_DIR` | `~/.gemini/codex-collab-logs` | 单次运行 stdout/stderr 日志目录（自动保留最近 80 个文件） |
| `CODEX_AGY_NO_TELEMETRY` | `0` | 设为 `1` 关闭本地遥测日志写入 |

</details>

---

## 📦 目录结构

```text
codex-collab/
├── plugin.json                                   # Antigravity 插件清单
├── assets/
│   ├── logo.svg                                  # 插件矢量图标
│   └── bento-preview.svg                         # Bento 实时监控台预览图
├── sidecars/collab_board/
│   ├── sidecar.json                              # 跨平台 Node Sidecar 配置
│   ├── package.json                              # ESM 模块配置
│   ├── main.mjs                                  # 高速首尾日志解析与状态 API
│   └── index.html                                # Bento 实时监控界面（亮/暗双色主题）
└── skills/codex-collab/
    ├── SKILL.md                                  # L0–L3 自适应协作技能说明
    ├── references/patterns.md                    # 多系统与工作流配方参考
    └── scripts/
        ├── codex_run.mjs                         # 零依赖跨平台 Node.js 核心执行器
        ├── codex_run.sh                          # POSIX 快捷封装（macOS / Linux）
        ├── codex_run.ps1                         # PowerShell 快捷封装（Windows）
        └── codex_run.cmd                         # CMD 快捷封装（Windows）
```

---

## 📄 开源协议

本项目基于 [MIT License](./LICENSE) 开源，欢迎提交 Issue 与 Pull Request！
