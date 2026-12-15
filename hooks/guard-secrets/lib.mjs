// lib.mjs - shared helpers for the Guardrails hooks.
// No dependencies. Needs Node.js 18 or later.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const HOOK_DIR = path.dirname(fileURLToPath(import.meta.url));

export const DEFAULTS = {
  lang: 'en',
  level: 'balanced', // careful | balanced | fast
  bash: {
    enabled: true,
    protectedBranches: ['main', 'master', 'production', 'release'],
    allow: [],
    extraDeny: [],
    extraAsk: [],
    disable: [],
  },
  secrets: {
    enabled: true,
    readAction: 'deny',
    writeAction: 'ask',
    scanContent: true,
    contentAction: 'deny',
    extraPaths: [],
    allowPaths: [],
  },
  files: {
    enabled: true,
    lockfiles: 'deny',
    generated: 'deny',
    generatedDirs: ['node_modules', 'dist', '.next', '.nuxt', '.svelte-kit', '.turbo', 'coverage', 'target', 'vendor', '.venv', 'venv', '__pycache__'],
    migrations: 'ask',
    ci: 'careful',
    guardrailFiles: 'ask',
    outsideProject: 'ask',
    protectTests: 'ask',
    extraProtected: [],
    allowPaths: [],
  },
  format: { enabled: true, commands: {}, timeoutSec: 15 },
  checks: {
    enabled: true,
    commands: [],
    autoDetect: true,
    onlyIfChanged: true,
    timeoutSec: 120,
    maxBlocksPerSession: 3,
    outputTailLines: 40,
  },
  brief: { enabled: true, handoffFile: '.claude/HANDOFF.md', maxHandoffChars: 4000, reminders: [] },
  compact: { enabled: true, extra: [] },
  notify: { enabled: true, method: 'terminal', sequence: 'auto', bell: true },
  log: { enabled: true, file: '.claude/logs/commands.log', maxBytes: 1048576 },
  statusline: {
    segments: ['model', 'context', 'five_hour', 'seven_day', 'branch', 'cost'],
    warnAt: 70,
    dangerAt: 90,
    color: true,
    barWidth: 10,
  },
};

function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

export function deepMerge(base, over) {
  if (!isObj(base) || !isObj(over)) return over === undefined ? base : over;
  const out = { ...base };
  for (const k of Object.keys(over)) {
    out[k] = isObj(base[k]) && isObj(over[k]) ? deepMerge(base[k], over[k]) : over[k];
  }
  return out;
}

// Reads guard.config.json next to the hooks. A broken config never switches
// the guards off: the defaults are used and a warning goes to stderr.
export function loadConfig(dir = HOOK_DIR) {
  let cfg = DEFAULTS;
  const file = process.env.GUARDRAILS_CONFIG || path.join(dir, 'guard.config.json');
  try {
    if (fs.existsSync(file)) cfg = deepMerge(DEFAULTS, JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch (err) {
    process.stderr.write(`[guardrails] guard.config.json could not be read (${err.message}). Using defaults.\n`);
  }
  if (process.env.GUARDRAILS_LANG) cfg = { ...cfg, lang: process.env.GUARDRAILS_LANG };
  if (process.env.GUARDRAILS_LEVEL) cfg = { ...cfg, level: process.env.GUARDRAILS_LEVEL };
  if (!['careful', 'balanced', 'fast'].includes(cfg.level)) cfg = { ...cfg, level: 'balanced' };
  return cfg;
}

export function readStdin() {
  return new Promise((resolve) => {
    let data = '';
    if (process.stdin.isTTY) return resolve('');
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (c) => (data += c));
    process.stdin.on('end', () => resolve(data));
    process.stdin.on('error', () => resolve(data));
  });
}

export async function readInput() {
  const raw = await readStdin();
  if (!raw.trim()) return {};
  return JSON.parse(raw);
}

// Picks the message in the configured language.
export function msg(cfg, en, ja) {
  return cfg && cfg.lang === 'ja' && ja ? ja : en;
}

export function out(obj) {
  process.stdout.write(JSON.stringify(obj));
}

// PreToolUse verdicts. Always exit 0 so Claude Code reads the JSON.
export function preToolUse(decision, reason) {
  out({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: decision,
      permissionDecisionReason: `[guardrails] ${reason}`,
    },
  });
  process.exit(0);
}

export function pass() {
  process.exit(0);
}

// Wraps a guard so that a bug in the guard asks the user instead of
// silently letting the call through or blocking everything.
export async function runGuard(main) {
  try {
    await main();
  } catch (err) {
    preToolUse('ask', `Guard error: ${err && err.message ? err.message : err}. Check this call yourself before allowing it.`);
  }
}

export function toPosix(p) {
  return String(p || '').replace(/\\/g, '/');
}

export function projectDir(input) {
  return toPosix(process.env.CLAUDE_PROJECT_DIR || (input && input.cwd) || process.cwd()).replace(/\/+$/, '') || '/';
}

export function homeDir() {
  return toPosix(os.homedir()).replace(/\/+$/, '');
}

// Lower-cases Windows drive paths so comparisons work on that platform.
function canon(p) {
  let s = toPosix(p).replace(/\/+/g, '/');
  if (/^[A-Za-z]:\//.test(s)) s = s.toLowerCase();
  return s;
}

export function expandHome(p) {
  const s = toPosix(p);
  if (s === '~') return homeDir();
  if (s.startsWith('~/')) return homeDir() + s.slice(1);
  return s;
}

// Resolves a path the way the tool will see it, without touching the disk.
export function resolvePath(p, cwd) {
  let s = expandHome(p);
  if (!s) return '';
  const isAbs = s.startsWith('/') || /^[A-Za-z]:\//.test(s);
  if (!isAbs) s = toPosix(cwd || process.cwd()).replace(/\/+$/, '') + '/' + s;
  const drive = /^[A-Za-z]:/.test(s) ? s.slice(0, 2) : '';
  const parts = [];
  for (const seg of s.slice(drive.length).split('/')) {
    if (!seg || seg === '.') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return drive + '/' + parts.join('/');
}

export function isInside(child, parent) {
  const c = canon(child).replace(/\/+$/, '');
  const p = canon(parent).replace(/\/+$/, '');
  if (!p) return true;
  return c === p || c.startsWith(p + '/');
}

export function relTo(abs, root) {
  if (!isInside(abs, root)) return null;
  return toPosix(abs).slice(toPosix(root).replace(/\/+$/, '').length).replace(/^\/+/, '');
}

export function tmpDirs() {
  // The tests set GUARDRAILS_TMP_DIRS so results do not depend on the machine.
  if (process.env.GUARDRAILS_TMP_DIRS) {
    return process.env.GUARDRAILS_TMP_DIRS.split(path.delimiter).map((d) => toPosix(d).replace(/\/+$/, '')).filter(Boolean);
  }
  const list = ['/tmp', '/var/tmp', '/private/tmp', '/private/var/folders', '/var/folders', toPosix(os.tmpdir())];
  if (process.env.TMPDIR) list.push(toPosix(process.env.TMPDIR));
  if (process.env.TEMP) list.push(toPosix(process.env.TEMP));
  return [...new Set(list.map((d) => d.replace(/\/+$/, '')).filter(Boolean))];
}

// Small glob matcher: ** crosses folders, * stays inside one, ? is one char.
export function globToRegExp(glob) {
  let re = '';
  const g = toPosix(glob);
  for (let i = 0; i < g.length; i++) {
    const ch = g[i];
    if (ch === '*') {
      if (g[i + 1] === '*') {
        i++;
        if (g[i + 1] === '/') {
          i++;
          re += '(?:.*/)?';
        } else re += '.*';
      } else re += '[^/]*';
    } else if (ch === '?') re += '[^/]';
    else re += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + re + '$', 'i');
}

// True when the pattern matches the whole relative path, its base name,
// or any trailing part of it (so "secrets/**" matches "app/secrets/a.txt").
export function matchAny(patterns, relPath) {
  const rel = toPosix(relPath).replace(/^\/+/, '');
  const base = rel.split('/').pop();
  const parts = rel.split('/');
  for (const pat of patterns || []) {
    if (!pat) continue;
    const re = globToRegExp(pat);
    if (!toPosix(pat).includes('/')) {
      if (re.test(base)) return pat;
      continue;
    }
    for (let i = 0; i < parts.length; i++) {
      if (re.test(parts.slice(i).join('/'))) return pat;
    }
  }
  return null;
}

export function safeRegExps(list, flags = 'i') {
  const res = [];
  for (const src of list || []) {
    try {
      res.push(new RegExp(src, flags));
    } catch {
      process.stderr.write(`[guardrails] ignored an invalid pattern in guard.config.json: ${src}\n`);
    }
  }
  return res;
}

// Patterns for keys that should never be pasted into source files or logs.
export const SECRET_VALUE_PATTERNS = [
  ['private key block', /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/],
  ['AWS access key', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['GitHub token', /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b/],
  ['GitHub fine-grained token', /\bgithub_pat_[A-Za-z0-9_]{40,}\b/],
  ['Slack token', /\bxox[abprs]-[A-Za-z0-9-]{10,}\b/],
  ['Stripe live key', /\b(?:sk|rk)_live_[0-9A-Za-z]{16,}\b/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}\b/],
  ['Anthropic API key', /\bsk-ant-[A-Za-z0-9_-]{20,}\b/],
  ['OpenAI API key', /\bsk-(?:proj-)?[A-Za-z0-9_-]{32,}\b/],
  ['npm token', /\bnpm_[A-Za-z0-9]{36}\b/],
  ['SendGrid key', /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}\b/],
  ['Twilio key', /\bSK[0-9a-f]{32}\b/],
];

// Placeholder values such as sk_live_xxxxxxxxxxxxxxxx or AKIAIOSFODNN7EXAMPLE
// are not real keys, so they are not reported.
function looksLikePlaceholder(value) {
  const v = String(value);
  if (/example|dummy|placeholder|sample|your[_-]?|changeme|redacted|fake|test[_-]?key|xxxx|0000000|1234567/i.test(v)) return true;
  const body = v.replace(/^[A-Za-z]+[_-]/, '');
  return new Set(body.toLowerCase()).size <= 4;
}

export function findSecretValue(text) {
  if (!text) return null;
  const s = String(text);
  for (const [name, re] of SECRET_VALUE_PATTERNS) {
    const all = new RegExp(re.source, 'g');
    for (const m of s.matchAll(all)) {
      if (name === 'private key block' || !looksLikePlaceholder(m[0])) return name;
    }
  }
  return null;
}

export function maskSecrets(text) {
  let s = String(text || '');
  for (const [, re] of SECRET_VALUE_PATTERNS) {
    s = s.replace(new RegExp(re.source, 'g'), '[hidden]');
  }
  return s;
}

export function stateFile(sessionId, name) {
  const id = String(sessionId || 'nosession').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64) || 'nosession';
  return path.join(os.tmpdir(), `guardrails-${id}-${name}.json`);
}

export function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeJson(file, data) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data));
  } catch {
    /* state is best effort */
  }
}

// ---- git helpers shared by the session brief and the stop check ----

export function git(args, cwd, timeout = 4000) {
  try {
    const r = spawnSync('git', args, { cwd, encoding: 'utf8', timeout, windowsHide: true });
    return r.status === 0 ? r.stdout.replace(/\s+$/, '') : null;
  } catch {
    return null;
  }
}

// A short hash of "which commit, which files are changed, and when they were
// last saved". Two equal fingerprints mean nothing changed in between.
export function treeFingerprint(project) {
  const head = git(['rev-parse', 'HEAD'], project);
  const status = git(['status', '--porcelain'], project);
  if (status === null) return null;
  const h = crypto.createHash('sha1');
  h.update(String(head) + '\n' + status);
  const files = status.split('\n').filter(Boolean).slice(0, 300).map((l) => l.slice(3).split(' -> ').pop().replace(/^"|"$/g, ''));
  for (const f of files) {
    try {
      const st = fs.statSync(path.join(project, f));
      h.update(`${f}:${st.size}:${Math.floor(st.mtimeMs)}`);
    } catch {
      h.update(`${f}:gone`);
    }
  }
  return { hash: h.digest('hex'), dirty: status.length > 0, files };
}
