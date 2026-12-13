#!/usr/bin/env node
/**
 * Cross-platform wrapper for invoking local OpenAI Codex CLI from Antigravity
 * as subagent, planner, supervisor, or diff reviewer with restraint, severity
 * grading, recursion guards, and live sidecar telemetry.
 *
 * Works natively on macOS, Linux, and Windows (Node.js >= 18, zero deps).
 */
import { spawn, spawnSync } from 'node:child_process';
import {
  accessSync,
  appendFileSync,
  constants as fsConstants,
  createWriteStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  unlinkSync,
} from 'node:fs';
import { homedir, platform } from 'node:os';
import { delimiter, dirname, extname, join, resolve } from 'node:path';

const IS_WIN = platform() === 'win32';
const HOME = homedir();

function usage() {
  const text = [
    'Usage: node codex_run.mjs [options] [prompt]',
    '',
    'Options:',
    '  --workflow <gemini-work|codex-work>       Preset workflow: gemini-work->supervisor, codex-work->subagent',
    '  --role <subagent|plan|supervisor|review>  Collaboration role (overrides --workflow; default: supervisor)',
    '  --cd <dir>                                Working directory (default: current dir)',
    '  --model <model>                           Override Codex model',
    '  --effort <low|medium|high|xhigh>          Reasoning effort (defaults: medium for subagent, high for others)',
    '  --sandbox <mode>                          Override sandbox (read-only|workspace-write|danger-full-access)',
    '  --scope <paths>                           Allowed files/dirs for subagent edits (e.g. "src/a.py,tests/test_a.py")',
    '  --no-restraint                            Disable subagent anti-bloat restraint guardrail (keeps --scope)',
    '  --require-clean                           Abort subagent run unless Git working tree is clean',
    '  --no-diff-stat                            Do not print post-run git status/diff --stat for subagent',
    '  --session <id>                            Resume an existing Codex session ID',
    '  --ephemeral                               Do not persist session (ignored with --session)',
    '  --output <file>                           Save final message to file',
    '  --json                                    Stream raw JSONL events from codex exec',
    '  --uncommitted                             For --role review: review uncommitted changes',
    '  --base <branch>                           For --role review: review against base branch',
    '  --commit <sha>                            For --role review: review a specific commit',
    '  --prompt <text>                           Prompt text (or --prompt=<text>, -- before dash-prefixed text)',
    '  --prompt-file <file>                      Read prompt text from a UTF-8 file (great for multiline on Windows)',
    '  --doctor                                  Check environment, Node.js, and Codex CLI resolution',
    '  -h, --help                                Show this help',
  ].join('\n');
  process.stdout.write(`${text}\n`);
}

function fail(msg, code = 1) {
  process.stderr.write(`Error: ${msg}\n`);
  process.exit(code);
}

function isExecutableFile(filePath) {
  try {
    if (!filePath || !existsSync(filePath)) return false;
    const st = statSync(filePath);
    if (!st.isFile()) return false;
    if (IS_WIN) return true;
    accessSync(filePath, fsConstants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function findInPath(cmdName) {
  const pathEnv = process.env.PATH || process.env.Path || '';
  const dirs = pathEnv.split(delimiter).filter(Boolean);
  const exts = IS_WIN
    ? (process.env.PATHEXT || '.EXE;.CMD;.BAT;.COM')
        .split(';')
        .filter(Boolean)
        .map((e) => e.toLowerCase())
    : [''];

  for (const dir of dirs) {
    if (IS_WIN) {
      const hasExt = Boolean(extname(cmdName));
      const candidates = hasExt ? [join(dir, cmdName)] : exts.map((ext) => join(dir, `${cmdName}${ext}`));
      candidates.push(join(dir, cmdName));
      for (const c of candidates) {
        if (isExecutableFile(c)) return c;
      }
    } else {
      const c = join(dir, cmdName);
      if (isExecutableFile(c)) return c;
    }
  }
  return '';
}

function resolveCodexBin() {
  if (process.env.CODEX_BIN) {
    const explicit = process.env.CODEX_BIN.trim();
    if (isExecutableFile(explicit)) return explicit;
    fail(`CODEX_BIN='${explicit}' does not exist or is not executable.`, 127);
  }

  const fromPath = findInPath('codex');
  if (fromPath) return fromPath;

  const candidates = [];
  if (platform() === 'darwin') {
    candidates.push(
      '/Applications/Codex.app/Contents/Resources/codex-cli/bin/codex',
      '/Applications/Codex.app/Contents/Resources/codex',
      '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex',
      join(HOME, 'Applications', 'Codex.app', 'Contents', 'Resources', 'codex-cli', 'bin', 'codex'),
      join(HOME, 'Applications', 'Codex.app', 'Contents', 'Resources', 'codex'),
      join(HOME, 'Applications', 'ChatGPT.app', 'Contents', 'Resources', 'codex-cli', 'bin', 'codex'),
      '/opt/homebrew/bin/codex',
      '/usr/local/bin/codex',
      join(HOME, '.local', 'bin', 'codex'),
      join(HOME, '.npm-global', 'bin', 'codex'),
      join(HOME, '.volta', 'bin', 'codex'),
      join(HOME, '.cargo', 'bin', 'codex'),
    );
  } else if (IS_WIN) {
    const appData = process.env.APPDATA || join(HOME, 'AppData', 'Roaming');
    const localAppData = process.env.LOCALAPPDATA || join(HOME, 'AppData', 'Local');
    candidates.push(
      join(appData, 'npm', 'codex.cmd'),
      join(appData, 'npm', 'codex.exe'),
      join(localAppData, 'Programs', 'Codex', 'resources', 'codex-cli', 'bin', 'codex.exe'),
      join(localAppData, 'Programs', 'ChatGPT', 'resources', 'codex-cli', 'bin', 'codex.exe'),
      join(localAppData, 'Microsoft', 'WinGet', 'Links', 'codex.exe'),
      join(localAppData, 'pnpm', 'codex.cmd'),
      join(localAppData, 'pnpm', 'codex.exe'),
      join(HOME, 'scoop', 'shims', 'codex.exe'),
      join(HOME, 'scoop', 'shims', 'codex.cmd'),
      join(HOME, '.volta', 'bin', 'codex.exe'),
      join(HOME, '.cargo', 'bin', 'codex.exe'),
      join(HOME, '.local', 'bin', 'codex.exe'),
    );
  } else {
    candidates.push(
      join(HOME, '.local', 'bin', 'codex'),
      join(HOME, '.npm-global', 'bin', 'codex'),
      join(HOME, '.volta', 'bin', 'codex'),
      join(HOME, '.local', 'share', 'pnpm', 'codex'),
      join(HOME, '.cargo', 'bin', 'codex'),
      '/usr/local/bin/codex',
      '/usr/bin/codex',
      '/snap/bin/codex',
    );
  }

  for (const c of candidates) {
    if (isExecutableFile(c)) return c;
  }
  return '';
}

/**
 * On Windows, npm installs global CLIs as `.cmd` shims. Node >= 20.12 rejects
 * spawning `.cmd` without `shell: true`. When possible, resolve the underlying
 * JS script directly so we can spawn `process.execPath` with `shell: false`.
 */
function buildSpawnSpec(codexBin, args) {
  if (IS_WIN && /\.(cmd|bat)$/i.test(codexBin)) {
    try {
      const content = readFileSync(codexBin, 'utf-8');
      const m = content.match(/"%~dp0\\([^"\r\n]+\.(?:c?m?js))"/i);
      if (m) {
        const jsTarget = resolve(dirname(codexBin), m[1]);
        if (existsSync(jsTarget)) {
          return { command: process.execPath, args: [jsTarget, ...args], shell: false };
        }
      }
    } catch {
      // fall back to cmd.exe
    }
    return { command: codexBin, args, shell: true };
  }
  return { command: codexBin, args, shell: false };
}

function parseArgs(argv) {
  const opts = {
    workflow: '',
    role: '',
    roleSet: false,
    workdir: process.cwd(),
    model: '',
    effort: '',
    sandbox: '',
    scope: '',
    noRestraint: false,
    requireClean: false,
    diffStat: true,
    sessionId: '',
    ephemeral: false,
    outputFile: '',
    rawJson: false,
    uncommitted: false,
    baseBranch: '',
    commitSha: '',
    prompt: '',
    promptFile: '',
    doctor: false,
    help: false,
  };

  const requireNonEmpty = (flag, val) => {
    if (!val) fail(`${flag} requires a non-empty value.`);
    return val;
  };
  const takeVal = (i, flag) => {
    if (i + 1 >= argv.length || !argv[i + 1] || argv[i + 1].startsWith('-')) {
      fail(`${flag} requires a non-flag value (use ${flag}=... or -- for dash-prefixed text).`);
    }
    return argv[i + 1];
  };

  const positional = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') {
      positional.push(...argv.slice(i + 1));
      break;
    }
    if (arg === '-h' || arg === '--help') {
      opts.help = true;
      continue;
    }
    if (arg === '--doctor') {
      opts.doctor = true;
      continue;
    }
    if (arg === '--no-restraint') { opts.noRestraint = true; continue; }
    if (arg === '--require-clean') { opts.requireClean = true; continue; }
    if (arg === '--no-diff-stat') { opts.diffStat = false; continue; }
    if (arg === '--ephemeral') { opts.ephemeral = true; continue; }
    if (arg === '--json') { opts.rawJson = true; continue; }
    if (arg === '--uncommitted') { opts.uncommitted = true; continue; }

    const eqIdx = arg.indexOf('=');
    const hasEq = arg.startsWith('--') && eqIdx > 2;
    const key = hasEq ? arg.slice(0, eqIdx) : arg;
    const eqVal = hasEq ? arg.slice(eqIdx + 1) : '';

    const readOpt = (flag) => {
      if (hasEq) return requireNonEmpty(flag, eqVal);
      const v = takeVal(i, flag);
      i += 1;
      return v;
    };

    switch (key) {
      case '--workflow': opts.workflow = readOpt('--workflow'); break;
      case '--role': opts.role = readOpt('--role'); opts.roleSet = true; break;
      case '--cd': opts.workdir = readOpt('--cd'); break;
      case '--model': opts.model = readOpt('--model'); break;
      case '--effort': opts.effort = readOpt('--effort'); break;
      case '--sandbox': opts.sandbox = readOpt('--sandbox'); break;
      case '--scope': opts.scope = readOpt('--scope'); break;
      case '--session': opts.sessionId = readOpt('--session'); break;
      case '--output': opts.outputFile = readOpt('--output'); break;
      case '--base': opts.baseBranch = readOpt('--base'); break;
      case '--commit': opts.commitSha = readOpt('--commit'); break;
      case '--prompt': opts.prompt = readOpt('--prompt'); break;
      case '--prompt-file': opts.promptFile = readOpt('--prompt-file'); break;
      default:
        if (arg.startsWith('-')) {
          fail(`unknown option '${arg}'. Use -- or --prompt=... for text starting with '-'.`);
        }
        positional.push(arg);
    }
  }

  if (positional.length > 0) {
    const joined = positional.join(' ');
    opts.prompt = opts.prompt ? `${opts.prompt} ${joined}` : joined;
  }

  return opts;
}

function readStdinSync() {
  try {
    if (process.stdin.isTTY) return '';
    return readFileSync(0, 'utf-8');
  } catch {
    return '';
  }
}

function isGitRepo(workdir) {
  const res = spawnSync('git', ['-C', workdir, 'rev-parse', '--is-inside-work-tree'], {
    stdio: 'ignore',
  });
  return res.status === 0;
}

function buildSupervisorPrompt(targetDesc) {
  return [
    '[Role: Independent Supervisor / Reviewer — Severity-Graded]',
    'Do NOT modify any files. Inspect only what is needed and return concise, actionable findings.',
    'Language: 默认使用简体中文进行思考、分析、评审与汇报（保留代码标识符、文件路径、命令与 Verdict/分级标记原文），除非任务明确要求其他语言。',
    'Classify every finding strictly as:',
    '- [BLOCKER]: correctness bug, data loss risk, security vulnerability, broken interface contract, or failing core test.',
    '- [NIT/OPTIONAL]: extra defensive checks, style preferences, micro-optimizations, or additional stress/fuzz tests.',
    '',
    'Verdict rule:',
    '- Output Verdict: NEEDS_REVISION ONLY if at least one [BLOCKER] exists.',
    '- If only [NIT/OPTIONAL] items exist (or none), Verdict MUST be PASS.',
    '',
    targetDesc,
  ].join('\n');
}

function buildPlanPrompt(task) {
  return [
    '[Role: Plan-First Architect (Read-Only)]',
    'Do NOT modify files or run heavy test suites. 请默认使用简体中文输出一份最小且可落地的执行方案（保留代码标识符与路径原文）:',
    '1. Exact files to touch (no speculative refactoring outside scope).',
    '2. Minimal diff design and interface contracts.',
    '3. Exact targeted verification commands to run after edits.',
    '',
    'Task:',
    task,
  ].join('\n');
}

function buildSubagentPrompt(task, scope, noRestraint) {
  const scopeLine = scope
    ? `Allowed edit scope ONLY: ${scope}. Do NOT modify any files outside this scope.`
    : '';

  if (noRestraint) {
    return scopeLine ? `- ${scopeLine}\n\nTask:\n${task}` : task;
  }

  return [
    '[Role: Bounded Subagent — Execution Restraint]',
    `- ${scopeLine || 'Stay strictly within the files/modules required by the task.'}`,
    '- 默认使用简体中文说明操作过程、修改摘要与结果汇报（保留代码、路径与命令原文），除非任务明确要求其他语言。',
    '- Do NOT refactor unrelated code, rename symbols outside scope, or add unsolicited defensive checks, stress tests, or documentation regression scripts.',
    '- Run ONLY the verification commands requested or strictly required for your edits.',
    '- Report modified files, exact test output, and any blockers.',
    '',
    'Task:',
    task,
  ].join('\n');
}

function parseCodexHeader(errText) {
  const head = errText.slice(0, 4096);
  const headerEnd = head.search(/\r?\n(?:user|codex|exec)\r?\n/);
  const block = headerEnd >= 0 ? head.slice(0, headerEnd) : head;

  const verMatch = block.match(/OpenAI Codex\s+(v[^\s\r\n]+)/i);
  const modelMatch = block.match(/^model:\s*(.+)$/im);
  const providerMatch = block.match(/^provider:\s*(.+)$/im);
  const effortMatch = block.match(/^reasoning effort:\s*(.+)$/im);
  const sidMatch = block.match(/^session id:\s*([0-9a-f-]+)/im);

  return {
    codex_version: verMatch ? verMatch[1].trim() : '',
    resolved_model: modelMatch ? modelMatch[1].trim() : '',
    provider: providerMatch ? providerMatch[1].trim() : '',
    resolved_effort: effortMatch ? effortMatch[1].trim() : '',
    session_id: sidMatch ? sidMatch[1].trim() : '',
  };
}

function pruneOldLogs(logDir, keep = 80) {
  try {
    const entries = readdirSync(logDir)
      .filter((f) => f.endsWith('.log'))
      .map((f) => {
        const full = join(logDir, f);
        try {
          return { full, mtime: statSync(full).mtimeMs };
        } catch {
          return { full, mtime: 0 };
        }
      })
      .sort((a, b) => b.mtime - a.mtime);

    for (const old of entries.slice(keep)) {
      try {
        unlinkSync(old.full);
      } catch {
        // ignore
      }
    }
  } catch {
    // ignore
  }
}

function emitTelemetry(ctx, phase, extras = {}) {
  if (process.env.CODEX_AGY_NO_TELEMETRY === '1') return;
  try {
    mkdirSync(dirname(ctx.telemetryLog), { recursive: true });
    mkdirSync(ctx.logDir, { recursive: true });

    const promptTxt = ctx.rawPrompt || '';
    const ev = {
      ts: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
      ts_ms: Date.now(),
      phase,
      run_id: ctx.runId,
      source: 'codex_run',
      direction: 'Gemini → Codex',
      platform: platform(),
      workflow: ctx.workflow || 'direct',
      role: ctx.role,
      model: ctx.model || 'default',
      effort: ctx.effort,
      sandbox: ctx.sandbox,
      scope: ctx.scope,
      workdir: ctx.workdir,
      depth: ctx.depth,
      max_depth: ctx.maxDepth,
      agy_conversation_id: process.env.ANTIGRAVITY_CONVERSATION_ID || '',
      restraint: !ctx.noRestraint,
      require_clean: ctx.requireClean,
      prompt_preview: promptTxt.replace(/\s+/g, ' ').trim().slice(0, 180),
      task_prompt: promptTxt.slice(0, 4000),
      log_out: ctx.logOut,
      log_err: ctx.logErr,
    };

    if (phase === 'end') {
      const exitCode = extras.exitCode ?? 0;
      ev.exit_code = exitCode;
      ev.duration_ms = extras.durationMs ?? 0;
      ev.diff_summary = (extras.diffSummary || '').slice(0, 1500);

      let txtOut = '';
      let txtErr = '';
      if (existsSync(ctx.logOut)) {
        try { txtOut = readFileSync(ctx.logOut, 'utf-8'); } catch {}
      }
      if (existsSync(ctx.logErr)) {
        try { txtErr = readFileSync(ctx.logErr, 'utf-8'); } catch {}
      }

      const hdr = parseCodexHeader(txtErr);
      if (hdr.resolved_model) ev.resolved_model = hdr.resolved_model;
      if (hdr.resolved_effort) ev.resolved_effort = hdr.resolved_effort;
      if (hdr.provider) ev.provider = hdr.provider;
      if (hdr.codex_version) ev.codex_version = hdr.codex_version;

      let errAgentPart = '';
      const agentIdx = txtErr.search(/(?:^|\r?\n)(?:codex|exec)\r?\n/);
      if (agentIdx >= 0) errAgentPart = txtErr.slice(agentIdx);
      const replyText = txtOut.trim() || errAgentPart;
      const combined = `${txtErr}\n${txtOut}`;

      const sidFallback = combined.match(/session id:\s*([0-9a-f-]+)/i);
      ev.session_id = hdr.session_id || (sidFallback ? sidFallback[1] : ctx.sessionId || '');

      const strictVerdicts = [...replyText.matchAll(/^(?:\*{0,2})Verdict:\s*(PASS|NEEDS_REVISION)\b/gm)];
      const looseVerdicts = strictVerdicts.length
        ? strictVerdicts
        : [...replyText.matchAll(/Verdict:\s*(PASS|NEEDS_REVISION)\b/g)];
      ev.verdict = looseVerdicts.length ? looseVerdicts[looseVerdicts.length - 1][1] : '';

      ev.blocker_count = [...replyText.matchAll(/^\s*[-*]?\s*\[BLOCKER\]/gm)].length;
      ev.nit_count = [...replyText.matchAll(/^\s*[-*]?\s*\[NIT\/OPTIONAL\]/gm)].length;

      const tokMatches = [...combined.matchAll(/tokens used\s*\r?\n\s*([0-9,]+)/gi)];
      ev.tokens_used = tokMatches.length
        ? Number.parseInt(tokMatches[tokMatches.length - 1][1].replace(/,/g, ''), 10)
        : null;

      ev.status = exitCode === 0 ? 'done' : 'error';
      pruneOldLogs(ctx.logDir, 80);
    } else {
      ev.session_id = ctx.sessionId || '';
      ev.status = 'running';
    }

    appendFileSync(ctx.telemetryLog, `${JSON.stringify(ev)}\n`, 'utf-8');
  } catch {
    // telemetry must never break execution
  }
}

async function runLoggedCommand(codexBin, codexArgs, stdinText, ctx) {
  const telemetryEnabled = process.env.CODEX_AGY_NO_TELEMETRY !== '1';
  let outStream = null;
  let errStream = null;

  if (telemetryEnabled) {
    try {
      mkdirSync(ctx.logDir, { recursive: true });
      outStream = createWriteStream(ctx.logOut);
      errStream = createWriteStream(ctx.logErr);
    } catch {
      outStream = null;
      errStream = null;
    }
  }

  const spec = buildSpawnSpec(codexBin, codexArgs);
  const childEnv = {
    ...process.env,
    CODEX_AGY_COLLAB_DEPTH: String(ctx.depth),
  };

  return new Promise((resolveExit) => {
    const child = spawn(spec.command, spec.args, {
      cwd: ctx.workdir,
      env: childEnv,
      shell: spec.shell,
      stdio: [stdinText != null ? 'pipe' : 'ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    if (stdinText != null && child.stdin) {
      child.stdin.on('error', () => {});
      child.stdin.end(stdinText, 'utf-8');
    }

    child.stdout.on('data', (chunk) => {
      process.stdout.write(chunk);
      if (outStream) outStream.write(chunk);
    });
    child.stderr.on('data', (chunk) => {
      process.stderr.write(chunk);
      if (errStream) errStream.write(chunk);
    });

    let finished = false;
    const done = (code) => {
      if (finished) return;
      finished = true;
      const waits = [];
      if (outStream) waits.push(new Promise((r) => outStream.end(r)));
      if (errStream) waits.push(new Promise((r) => errStream.end(r)));
      Promise.all(waits).then(() => resolveExit(code));
    };

    child.on('error', (err) => {
      process.stderr.write(`Error spawning Codex CLI: ${err.message}\n`);
      done(127);
    });
    child.on('close', (code, signal) => {
      if (typeof code === 'number') done(code);
      else done(signal ? 128 : 1);
    });
  });
}

function runDoctor() {
  const codexBin = resolveCodexBin();
  const telemetryLog = process.env.CODEX_AGY_TELEMETRY_LOG || join(HOME, '.gemini', 'codex-collab-events.jsonl');
  const logDir = process.env.CODEX_AGY_LOG_DIR || join(HOME, '.gemini', 'codex-collab-logs');
  let codexVersion = '(not found)';
  if (codexBin) {
    const spec = buildSpawnSpec(codexBin, ['--version']);
    const r = spawnSync(spec.command, spec.args, { encoding: 'utf-8', shell: spec.shell, windowsHide: true });
    codexVersion = (r.stdout || r.stderr || '').trim() || `exit ${r.status}`;
  }
  const report = {
    os: platform(),
    node: process.version,
    codex_bin: codexBin || null,
    codex_version: codexVersion,
    telemetry_log: telemetryLog,
    log_dir: logDir,
  };
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  process.exit(codexBin ? 0 : 127);
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    usage();
    process.exit(0);
  }
  if (opts.doctor) {
    runDoctor();
    return;
  }

  if (opts.promptFile) {
    if (!existsSync(opts.promptFile)) {
      fail(`prompt file not found: '${opts.promptFile}'.`);
    }
    const fileContent = readFileSync(opts.promptFile, 'utf-8');
    opts.prompt = opts.prompt ? `${opts.prompt}\n${fileContent}` : fileContent;
  }

  if (!opts.prompt) {
    const piped = readStdinSync();
    if (piped) opts.prompt = piped;
  }

  if (opts.workdir === '-' || !existsSync(opts.workdir) || !statSync(opts.workdir).isDirectory()) {
    fail(`invalid working directory '${opts.workdir}'.`);
  }
  const workdir = realpathSync(opts.workdir);

  const codexBin = resolveCodexBin();
  if (!codexBin) {
    fail(
      'codex CLI not found in PATH or standard install directories. Install `@openai/codex` or set CODEX_BIN to override.',
      127,
    );
  }

  const prevDepth = Number.parseInt(process.env.CODEX_AGY_COLLAB_DEPTH || '0', 10) || 0;
  const maxDepth = Number.parseInt(process.env.CODEX_AGY_MAX_DEPTH || '2', 10) || 2;
  if (prevDepth >= maxDepth) {
    fail(`recursion depth limit reached (CODEX_AGY_COLLAB_DEPTH=${prevDepth} >= ${maxDepth}).`, 2);
  }
  const depth = prevDepth + 1;

  if (opts.workflow) {
    switch (opts.workflow) {
      case 'gemini-work':
      case 'geminiwork':
        if (!opts.roleSet) opts.role = 'supervisor';
        break;
      case 'codex-work':
      case 'codexwork':
        if (!opts.roleSet) opts.role = 'subagent';
        break;
      default:
        fail(`invalid --workflow '${opts.workflow}' (expected gemini-work or codex-work).`);
    }
  }

  let role = opts.role || 'supervisor';
  let sandbox = opts.sandbox;
  let effort = opts.effort;

  switch (role) {
    case 'subagent':
      if (!sandbox) sandbox = 'workspace-write';
      if (!effort) effort = 'medium';
      break;
    case 'plan':
    case 'supervisor':
    case 'review':
      if (!sandbox) sandbox = 'read-only';
      if (!effort) effort = 'high';
      break;
    default:
      fail(`invalid --role '${role}' (expected subagent, plan, supervisor, or review).`);
  }

  if (role !== 'review' && (opts.uncommitted || opts.baseBranch || opts.commitSha)) {
    fail('--uncommitted, --base, and --commit can only be used with --role review.');
  }

  const parentOpts = ['-s', sandbox, '-C', workdir];
  const subOpts = ['-c', `model_reasoning_effort="${effort}"`, '--skip-git-repo-check'];
  if (opts.model) subOpts.push('-m', opts.model);
  if (opts.rawJson) subOpts.push('--json');
  if (opts.outputFile) subOpts.push('-o', opts.outputFile);
  if (opts.ephemeral && !opts.sessionId) subOpts.push('--ephemeral');

  const telemetryLog = process.env.CODEX_AGY_TELEMETRY_LOG || join(HOME, '.gemini', 'codex-collab-events.jsonl');
  const logDir = process.env.CODEX_AGY_LOG_DIR || join(HOME, '.gemini', 'codex-collab-logs');
  const runId = `codex-${Math.floor(Date.now() / 1000)}-${process.pid}`;
  const logOut = join(logDir, `${runId}.out.log`);
  const logErr = join(logDir, `${runId}.err.log`);

  if (role === 'subagent' && opts.requireClean) {
    if (!isGitRepo(workdir)) {
      fail(`'${workdir}' is not a Git working tree (--require-clean set).`, 3);
    }
    const st = spawnSync('git', ['-C', workdir, 'status', '--porcelain', '--untracked-files=all'], {
      encoding: 'utf-8',
    });
    if (st.status !== 0) {
      fail(`failed to inspect Git status in '${workdir}' (--require-clean set).`, 3);
    }
    if ((st.stdout || '').trim().length > 0) {
      fail(`Git working tree in '${workdir}' is not clean (--require-clean set).`, 3);
    }
  }

  let rawPrompt = opts.prompt;
  let codexArgs = [];
  let stdinPayload = null;

  if (role === 'review') {
    let targetCount = 0;
    let reviewScope = '';
    if (opts.uncommitted) {
      targetCount += 1;
      reviewScope = `Review uncommitted changes (git status / git diff / untracked files) in ${workdir}.`;
    }
    if (opts.baseBranch) {
      targetCount += 1;
      reviewScope = `Review git diff against base branch '${opts.baseBranch}' in ${workdir}.`;
    }
    if (opts.commitSha) {
      targetCount += 1;
      reviewScope = `Review commit '${opts.commitSha}' in ${workdir}.`;
    }
    if (targetCount > 1) {
      fail('--uncommitted, --base, and --commit are mutually exclusive.');
    }

    if (targetCount === 1 && !rawPrompt) {
      if (opts.sessionId) {
        fail('--session cannot be used with native --role review (--uncommitted/--base/--commit). Provide a custom prompt or omit --session.');
      }
      rawPrompt = reviewScope;
      codexArgs = ['exec', ...parentOpts, 'review', ...subOpts];
      if (opts.uncommitted) codexArgs.push('--uncommitted');
      if (opts.baseBranch) codexArgs.push('--base', opts.baseBranch);
      if (opts.commitSha) codexArgs.push('--commit', opts.commitSha);
    } else if (targetCount === 0 && !rawPrompt) {
      fail('--role review requires --uncommitted, --base, --commit, or a custom prompt.');
    } else {
      rawPrompt = `${reviewScope ? `${reviewScope}\n\n` : ''}Review focus:\n${rawPrompt}`;
      role = 'supervisor';
    }
  }

  if (codexArgs.length === 0) {
    if (!rawPrompt) {
      fail(`prompt is required for role '${role}'.`);
    }
    let finalPrompt = rawPrompt;
    if (role === 'supervisor') finalPrompt = buildSupervisorPrompt(`Task:\n${rawPrompt}`);
    else if (role === 'plan') finalPrompt = buildPlanPrompt(rawPrompt);
    else if (role === 'subagent') finalPrompt = buildSubagentPrompt(rawPrompt, opts.scope, opts.noRestraint);

    stdinPayload = finalPrompt;
    if (opts.sessionId) {
      codexArgs = ['exec', ...parentOpts, 'resume', ...subOpts, opts.sessionId, '-'];
    } else {
      codexArgs = ['exec', ...parentOpts, ...subOpts, '-'];
    }
  }

  const ctx = {
    telemetryLog,
    logDir,
    runId,
    logOut,
    logErr,
    workflow: opts.workflow,
    role,
    model: opts.model,
    effort,
    sandbox,
    scope: opts.scope,
    workdir,
    depth,
    maxDepth,
    noRestraint: opts.noRestraint,
    requireClean: opts.requireClean,
    sessionId: opts.sessionId,
    rawPrompt,
  };

  const startMs = Date.now();
  emitTelemetry(ctx, 'start');

  const exitCode = await runLoggedCommand(codexBin, codexArgs, stdinPayload, ctx);

  let diffSummary = '';
  const inGit = role === 'subagent' && isGitRepo(workdir);
  if (inGit) {
    const gs = spawnSync('git', ['-C', workdir, 'status', '--short', '--untracked-files=all'], {
      encoding: 'utf-8',
    });
    diffSummary = (gs.stdout || '').trim();
  }

  const durationMs = Math.max(0, Date.now() - startMs);
  emitTelemetry(ctx, 'end', { exitCode, durationMs, diffSummary });

  if (inGit && opts.diffStat && !opts.rawJson) {
    process.stdout.write(`\n--- Post-run Git Scope Check (${workdir}) ---\n`);
    if (diffSummary) process.stdout.write(`${diffSummary}\n`);
    const gd = spawnSync('git', ['-C', workdir, 'diff', '--stat'], { encoding: 'utf-8' });
    if (gd.stdout) process.stdout.write(gd.stdout);
  }

  process.exit(exitCode);
}

main().catch((err) => {
  process.stderr.write(`Error: ${err?.message || err}\n`);
  process.exit(1);
});
