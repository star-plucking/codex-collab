import {
  closeSync,
  existsSync,
  openSync,
  readdirSync,
  readFileSync,
  readSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { homedir, platform } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const HOME = homedir();
const IS_WIN = platform() === 'win32';
const TELEMETRY_PATH = process.env.CODEX_AGY_TELEMETRY_LOG || join(HOME, '.gemini', 'codex-collab-events.jsonl');
const LOG_DIR = process.env.CODEX_AGY_LOG_DIR || join(HOME, '.gemini', 'codex-collab-logs');
const HTML_PATH = join(__dirname, 'index.html');

async function loadSidecarSdk() {
  try {
    return await import('sidecar_sdk');
  } catch {
    const candidates = [
      join(HOME, '.gemini', 'config', 'node_modules', 'sidecar_sdk', 'index.mjs'),
      join(HOME, '.gemini', 'antigravity', 'node_modules', 'sidecar_sdk', 'index.mjs'),
    ];
    for (const candidate of candidates) {
      if (existsSync(candidate)) {
        return await import(pathToFileURL(candidate).href);
      }
    }
    throw new Error('Could not locate sidecar_sdk module.');
  }
}

function safeReadHead(filePath, maxBytes = 4096) {
  let fd = null;
  try {
    if (!filePath || !existsSync(filePath)) return '';
    const st = statSync(filePath);
    if (st.size <= 0) return '';
    const len = Math.min(st.size, maxBytes);
    const buf = Buffer.allocUnsafe(len);
    fd = openSync(filePath, 'r');
    const bytesRead = readSync(fd, buf, 0, len, 0);
    return buf.subarray(0, bytesRead).toString('utf-8');
  } catch {
    return '';
  } finally {
    if (fd !== null) {
      try { closeSync(fd); } catch {}
    }
  }
}

function safeReadTail(filePath, maxBytes = 48000) {
  let fd = null;
  try {
    if (!filePath || !existsSync(filePath)) return '';
    const st = statSync(filePath);
    if (st.size <= 0) return '';
    if (st.size <= maxBytes) {
      return readFileSync(filePath, 'utf-8');
    }
    const start = Math.max(0, st.size - maxBytes);
    const len = st.size - start;
    const buf = Buffer.allocUnsafe(len);
    fd = openSync(filePath, 'r');
    const bytesRead = readSync(fd, buf, 0, len, start);
    return buf.subarray(0, bytesRead).toString('utf-8');
  } catch {
    return '';
  } finally {
    if (fd !== null) {
      try { closeSync(fd); } catch {}
    }
  }
}

function parseCodexHeader(headText) {
  if (!headText) {
    return { codex_version: '', resolved_model: '', provider: '', resolved_effort: '', session_id: '' };
  }
  const headerEnd = headText.search(/\r?\n(?:user|codex|exec)\r?\n/);
  const block = headerEnd >= 0 ? headText.slice(0, headerEnd) : headText;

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

function normalizeEffort(val) {
  const v = String(val || '').trim().toLowerCase();
  if (v === 'low' || v === 'minimal') return 'low';
  if (v === 'medium' || v === 'med') return 'medium';
  if (v === 'high') return 'high';
  if (v === 'xhigh' || v === 'extra_high' || v === 'max') return 'xhigh';
  return v || '';
}

function parseCodexLiveTrace(run) {
  const errHead = safeReadHead(run.log_err, 4096);
  const hdr = parseCodexHeader(errHead);
  const errText = safeReadTail(run.log_err);
  const outText = safeReadTail(run.log_out);
  const combined = `${errHead}\n${errText}\n${outText}`;

  const sidMatch = combined.match(/session id:\s*([0-9a-f-]+)/i);
  const liveSessionId = run.session_id || hdr.session_id || (sidMatch ? sidMatch[1] : '');

  const resolvedModel =
    hdr.resolved_model ||
    run.resolved_model ||
    (run.model && run.model !== 'default' ? run.model : '') ||
    run.model ||
    'default';

  const resolvedEffort = normalizeEffort(hdr.resolved_effort || run.resolved_effort || run.effort);
  const provider = hdr.provider || run.provider || '';
  const codexVersion = hdr.codex_version || run.codex_version || '';

  const steps = [];
  const lines = errText.split(/\r?\n/);
  let i = 0;
  let pastUserPrompt = false;

  while (i < lines.length) {
    const line = lines[i];
    if (!pastUserPrompt) {
      if (line === 'codex' || line === 'exec') {
        pastUserPrompt = true;
      } else {
        i += 1;
        continue;
      }
    }

    if (line === 'codex') {
      const buf = [];
      i += 1;
      while (i < lines.length && lines[i] !== 'exec' && lines[i] !== 'tokens used' && lines[i] !== 'codex') {
        buf.push(lines[i]);
        i += 1;
      }
      const txt = buf.join('\n').trim();
      if (txt) {
        steps.push({ kind: 'thought', text: txt, meta: '', output: '' });
      }
      continue;
    }

    if (line === 'exec') {
      const cmdLine = (lines[i + 1] || '').trim();
      let statusLine = '';
      const outLines = [];
      let seenStatus = false;
      i += 2;
      while (i < lines.length && lines[i] !== 'exec' && lines[i] !== 'codex' && lines[i] !== 'tokens used') {
        const cur = lines[i];
        const trimmed = cur.trim();
        if (!seenStatus && /^(succeeded|failed|exited)\b/i.test(trimmed)) {
          statusLine = trimmed.replace(/:$/, '');
          seenStatus = true;
        } else if (seenStatus) {
          outLines.push(cur);
        }
        i += 1;
      }
      if (cmdLine) {
        const inMatch = cmdLine.match(/^(.*)\s+in\s+((?:\/|[A-Za-z]:[\\/])\S+)$/);
        steps.push({
          kind: 'exec',
          text: inMatch ? inMatch[1] : cmdLine,
          cwd: inMatch ? inMatch[2] : '',
          meta: statusLine || (run.status === 'running' ? 'running' : ''),
          running: !statusLine && run.status === 'running',
          failed: /\b(failed|exited)\b/i.test(statusLine) && !/exited with code 0/i.test(statusLine),
          output: outLines.join('\n').trim().slice(0, 3000),
        });
      }
      continue;
    }
    i += 1;
  }

  let finalOutput = outText.trim();
  if (run.source === 'agy_run' && finalOutput.startsWith('{')) {
    try {
      const parsed = JSON.parse(finalOutput);
      if (parsed && typeof parsed.response === 'string') {
        finalOutput = parsed.response;
      }
    } catch {
      // keep raw
    }
  }

  if (finalOutput && steps.length > 0) {
    const last = steps[steps.length - 1];
    if (last.kind === 'thought' && last.text.trim() === finalOutput.trim()) {
      steps.pop();
    }
  }

  let currentActivity = '';
  if (run.status === 'running') {
    const lastStep = steps[steps.length - 1];
    if (!lastStep) {
      currentActivity = 'Initializing…';
    } else if (lastStep.kind === 'exec' && lastStep.running) {
      currentActivity = `$ ${lastStep.text}`;
    } else if (lastStep.kind === 'exec') {
      currentActivity = 'Analyzing output…';
    } else {
      currentActivity = lastStep.text.split('\n')[0].slice(0, 120);
    }
  } else if (run.status === 'error') {
    currentActivity = `exit ${run.exit_code ?? '?'}`;
  } else {
    currentActivity = run.verdict || (steps.length ? steps[steps.length - 1].text.split('\n')[0].slice(0, 96) : 'Done');
  }

  let liveTokens = run.tokens_used;
  if (liveTokens == null) {
    const tokMatches = [...combined.matchAll(/tokens used\s*\r?\n\s*([0-9,]+)/gi)];
    if (tokMatches.length) {
      liveTokens = Number.parseInt(tokMatches[tokMatches.length - 1][1].replace(/,/g, ''), 10);
    }
  }

  const rawTail = [
    errText ? `=== stderr ===\n${errText.split(/\r?\n/).slice(-60).join('\n')}` : '',
    outText ? `=== stdout ===\n${outText.split(/\r?\n/).slice(-60).join('\n')}` : '',
  ].filter(Boolean).join('\n\n');

  return {
    live_session_id: liveSessionId,
    resolved_model: resolvedModel,
    resolved_effort: resolvedEffort,
    provider,
    codex_version: codexVersion,
    live_tokens: liveTokens,
    current_activity: currentActivity,
    steps: steps.slice(-30),
    final_output: finalOutput.slice(-8000),
    raw_tail: rawTail,
  };
}

function readRuns() {
  const byId = new Map();
  const order = [];
  if (!existsSync(TELEMETRY_PATH)) return [];
  const lines = readFileSync(TELEMETRY_PATH, 'utf-8').split(/\r?\n/).filter(Boolean);
  for (const line of lines.slice(-400)) {
    try {
      const ev = JSON.parse(line);
      if (!ev || !ev.run_id) continue;
      if (!byId.has(ev.run_id)) {
        order.push(ev.run_id);
        byId.set(ev.run_id, {
          run_id: ev.run_id,
          started_ts: ev.ts || '',
          ts_ms: ev.ts_ms || 0,
          source: ev.source || '',
          platform: ev.platform || '',
          direction: ev.direction || (ev.source === 'agy_run' ? 'Codex → Antigravity' : 'Gemini → Codex'),
          agy_conversation_id: ev.agy_conversation_id || '',
          workflow: ev.workflow || 'direct',
          role: ev.role || '',
          model: ev.model || '',
          resolved_model: ev.resolved_model || '',
          provider: ev.provider || '',
          codex_version: ev.codex_version || '',
          effort: ev.effort || '',
          resolved_effort: ev.resolved_effort || '',
          sandbox: ev.sandbox || '',
          scope: ev.scope || '',
          workdir: ev.workdir || '',
          prompt_preview: ev.prompt_preview || '',
          task_prompt: ev.task_prompt || ev.prompt_preview || '',
          log_out: ev.log_out || '',
          log_err: ev.log_err || '',
          status: ev.status || 'running',
          exit_code: null,
          duration_ms: null,
          session_id: ev.session_id || '',
          verdict: '',
          blocker_count: 0,
          nit_count: 0,
          tokens_used: null,
          diff_summary: '',
        });
      }
      const cur = byId.get(ev.run_id);
      if (ev.task_prompt) cur.task_prompt = ev.task_prompt;
      if (ev.agy_conversation_id && !cur.agy_conversation_id) cur.agy_conversation_id = ev.agy_conversation_id;
      if (ev.model && (!cur.model || cur.model === 'default')) cur.model = ev.model;
      if (ev.resolved_model) cur.resolved_model = ev.resolved_model;
      if (ev.resolved_effort) cur.resolved_effort = ev.resolved_effort;
      if (ev.provider) cur.provider = ev.provider;
      if (ev.codex_version) cur.codex_version = ev.codex_version;
      if (ev.phase === 'end') {
        cur.status = ev.status || (ev.exit_code === 0 ? 'done' : 'error');
        cur.exit_code = ev.exit_code ?? null;
        cur.duration_ms = ev.duration_ms ?? null;
        if (ev.session_id) cur.session_id = ev.session_id;
        if (ev.verdict) cur.verdict = ev.verdict;
        if (typeof ev.blocker_count === 'number') cur.blocker_count = ev.blocker_count;
        if (typeof ev.nit_count === 'number') cur.nit_count = ev.nit_count;
        if (typeof ev.tokens_used === 'number') cur.tokens_used = ev.tokens_used;
        if (ev.diff_summary) cur.diff_summary = ev.diff_summary;
      }
    } catch {
      // ignore malformed
    }
  }
  return order.reverse().slice(0, 40).map((id) => byId.get(id));
}

function toWorkspacePaths(uris) {
  if (!Array.isArray(uris)) return [];
  const out = [];
  for (const u of uris) {
    if (typeof u !== 'string' || !u) continue;
    try {
      if (u.startsWith('file://')) out.push(resolve(fileURLToPath(u)));
      else out.push(resolve(u));
    } catch {
      // ignore invalid URI
    }
  }
  return out;
}

function matchesWorkspace(workdir, wsPaths) {
  if (!workdir || !wsPaths.length) return false;
  const wd = IS_WIN ? resolve(workdir).toLowerCase() : resolve(workdir);
  return wsPaths.some((wsRaw) => {
    const ws = IS_WIN ? wsRaw.toLowerCase() : wsRaw;
    if (wd === ws) return true;
    const rel = relative(ws, wd);
    return Boolean(rel) && !rel.startsWith('..') && !isAbsolute(rel);
  });
}

function prioritizeRunning(list) {
  const running = list.filter((r) => r.status === 'running');
  const rest = list.filter((r) => r.status !== 'running');
  return [...running, ...rest];
}

function buildState(opts = {}) {
  const conversationId = typeof opts.conversationId === 'string' ? opts.conversationId : '';
  const filterMode = opts.filterMode === 'all' ? 'all' : 'conv';
  const selectedRunId = typeof opts.selectedRunId === 'string' ? opts.selectedRunId : '';
  const wsPaths = toWorkspacePaths(opts.workspaceUris);

  const allRuns = prioritizeRunning(readRuns());
  const convRuns = conversationId
    ? allRuns.filter(
        (r) =>
          r.agy_conversation_id === conversationId ||
          (!r.agy_conversation_id && matchesWorkspace(r.workdir, wsPaths)),
      )
    : allRuns;

  const runs = filterMode === 'conv' && conversationId ? convRuns : allRuns;
  const runningCount = runs.filter((r) => r.status === 'running').length;

  let target = null;
  let autoFollowing = true;
  if (selectedRunId) {
    const found = runs.find((r) => r.run_id === selectedRunId);
    if (found) {
      target = found;
      autoFollowing = false;
    }
  }
  if (!target) {
    target = runs[0] || null;
  }

  const activeDetail = target ? { run_id: target.run_id, ...parseCodexLiveTrace(target) } : null;
  return {
    runs,
    runningCount,
    totalAllCount: allRuns.length,
    convCount: convRuns.length,
    hasConversationId: Boolean(conversationId),
    filterMode,
    autoFollowing,
    activeDetail,
  };
}

const { SidecarApp, Response } = await loadSidecarSdk();
const app = new SidecarApp();

app.page('/', () => new Response(readFileSync(HTML_PATH, 'utf-8'), { contentType: 'text/html; charset=utf-8' }));
app.api('/api/state', (data) => buildState(data || {}), 'GET');
app.api('/api/state', (data) => buildState(data || {}), 'POST');
app.api('/api/clear', (data) => {
  if (existsSync(TELEMETRY_PATH)) writeFileSync(TELEMETRY_PATH, '', 'utf-8');
  if (existsSync(LOG_DIR)) {
    for (const f of readdirSync(LOG_DIR)) {
      if (f.endsWith('.log')) {
        try { unlinkSync(join(LOG_DIR, f)); } catch {}
      }
    }
  }
  return { ok: true, state: buildState(data || {}) };
}, 'POST');

await app.run();
