# Codex ↔ Antigravity 协作模式参考

> **默认语言约定**：除代码标识符、文件路径、命令行和 `[BLOCKER]`/`[NIT/OPTIONAL]`/`PASS`/`NEEDS_REVISION` 标记外，任务下发、方案说明、监工评审与总结汇报默认均使用**简体中文**。

## 跨平台脚本路径速查

以下示例中的 `<CODEX_RUN>` 按操作系统替换：

- **macOS / Linux**：
  ```bash
  node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs
  ```
- **Windows (PowerShell)**：
  ```powershell
  node "$env:USERPROFILE\.gemini\config\plugins\codex-collab\skills\codex-collab\scripts\codex_run.mjs"
  ```
- **环境自检（三端通用）**：
  ```bash
  <CODEX_RUN> --doctor
  ```

---

## 自适应路由速查（L0–L3）

| 级别 | 典型场景 | 做法 |
| :--- | :--- | :--- |
| **L0 · 本地直做** | ≤ 2 个文件或 ~50 行以内的修改、改文案/CSS/配置/导入/类型、小 Bug 修复、简单脚本 | Antigravity 直接改完自测，**不调用 `codex_run.mjs`** |
| **L1 · 轻量协作** | 2–5 个文件常规功能/UI/CRUD，方案明确、风险可控 | Antigravity 主写；仅在边界存疑时 `--role plan --effort medium`，或核心逻辑改动跑一次只读终审；低风险直出 |
| **L2 · 深度 `gemini-work`** | 跨模块新特性、多文件架构改造、3D/全栈、需浏览器实测或 `swarm` 并行 | Codex `plan`（`high`）→ Antigravity 构建实测 → Codex `supervisor`/`review` 终审 |
| **L3 · 精准 `codex-work`** | 复杂算法、底层并发/状态机 Bug、边界清晰的大块独立后端/测试重构 | Codex `subagent`（`--scope` + `--effort medium`）写核心切片，Antigravity 做接线、Diff 审计与联调 |

### 何时不要调用 Codex（反例清单）

- 改一个按钮样式、调整 Tailwind 类名、修改文案、补一个空值判断或修一个拼写/import 错误。
- 给已明确接口加 10–30 行工具函数、改配置文件或修单行类型报错。
- 纯探索性调试或阅读几个文件就能直接定位并修复的小问题。
- Codex 执行 `codex-work` 返回后只剩 1–2 处小编译/类型/格式瑕疵：**Antigravity 直接本地修掉并重跑测试**，不要为此再开一轮 `--session` 返修。

---

## 1. `gemini-work`：Plan-First + Antigravity 构建 + Codex 终审（L2）

1. **只读出方案（`plan`，`high` 深度；L1 轻量确认可用 `--effort medium`）**：
   ```bash
   node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
     --role plan --cd /path/to/repo \
     "请列出实现限流功能的最小修改文件清单、边界契约与验证命令。"
   ```
2. **执行**：剪去多余防御逻辑，由 Antigravity（单代理、`swarm` 或 `teamwork`）实现并完成测试/页面验证。
3. **只读终审（`gemini-work`，Blocker-Only；纯 UI/低风险 L1 改动可跳过）**：
   ```bash
   node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
     --workflow gemini-work --cd /path/to/repo \
     "请核对限流实现是否满足接口契约且无并发硬伤。"
   ```
   原生 Git Diff 审查（不附带额外 Prompt 时使用原生 `codex exec review`）：
   ```bash
   node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
     --role review --uncommitted --cd /path/to/repo
   ```

---

## 2. `codex-work`：有界核心切片 + 混合拆分收尾（L3）

只把核心算法/并发/独立后端切片交给 Codex，外围胶水与小瑕疵由 Antigravity 本地完成：

```bash
# 1) Codex 只负责核心限流器与对应单测（--scope 锁死边界）
node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
  --workflow codex-work \
  --cd /path/to/repo \
  --scope "src/limiter.py,tests/test_limiter.py" \
  --require-clean \
  "在 src/limiter.py 实现滑动窗口限流并运行 pytest tests/test_limiter.py。"
```

**Windows PowerShell 多行提示词推荐写法（`--prompt-file`）**：

```powershell
@'
在 src/limiter.py 实现滑动窗口限流，并补充对应并发单元测试。
要求：仅改动 scope 内文件，运行 pytest tests/test_limiter.py 验证通过。
'@ | Set-Content -Encoding UTF8 "$env:TEMP\codex_prompt.txt"

node "$env:USERPROFILE\.gemini\config\plugins\codex-collab\skills\codex-collab\scripts\codex_run.mjs" `
  --workflow codex-work `
  --cd "C:\workspace\my-repo" `
  --scope "src/limiter.py,tests/test_limiter.py" `
  --effort high `
  --prompt-file "$env:TEMP\codex_prompt.txt"
```

**混合拆分示例**：
- **交给 Codex**：`src/limiter.py` 滑动窗口/并发逻辑与 `tests/test_limiter.py` 单元测试。
- **Antigravity 本地直做**：把限流中间件挂进路由配置、补前端错误提示文案、以及顺手修掉 Codex 产物里漏掉的 1 行 import 或类型标注。

仅当核心算法或架构方向存在实质缺陷时，才在原会话继续返修：

```bash
node ~/.gemini/config/plugins/codex-collab/skills/codex-collab/scripts/codex_run.mjs \
  --workflow codex-work --cd /path/to/repo --session <session_id> \
  "补充 Redis 超时回退逻辑并重跑 pytest tests/test_limiter.py。"
```

---

## 3. Codex 监工调度 Antigravity Swarm / Teamwork (`agy-collab`，可选)

若本地已安装反向技能 `~/.codex/skills/agy-collab`，可在 Codex CLI 中反向调度 Antigravity：

```bash
~/.codex/skills/agy-collab/scripts/agy_run.sh \
  --orch swarm \
  --extract \
  --cd /path/to/repo \
  "并行重构后端接口并更新对应单元测试，使用中文汇报改动与测试结果。"
```

仅当存在 `[BLOCKER]` 时通过 `--conversation <id>` 发起返修（建议最多 2 轮）。
