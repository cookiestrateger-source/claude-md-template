#!/usr/bin/env node
// guard-secrets.mjs - PreToolUse hook that keeps secrets out of the chat.
//
// 1. Reading a secrets file (.env, keys, cloud credentials)   -> deny
// 2. Writing or deleting one                                  -> ask
// 3. Shell commands that print or copy one (cat .env, ...)    -> deny
// 4. Dumping every environment variable (env, printenv)       -> ask
// 5. Pasting a real key into a source file                    -> deny
//
// .env.example and other template files are always allowed.
// Edit guard.config.json (section "secrets") to tune it.

import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import {
  loadConfig, readInput, msg, preToolUse, pass, runGuard, toPosix, projectDir,
  resolvePath, relTo, matchAny, findSecretValue,
} from './lib.mjs';
import { allSegments, commandOf } from './shell.mjs';

export const SECRET_PATHS = [
  '.env', '.env.*', '*.env', '.envrc',
  '*.pem', '*.key', '*.p12', '*.pfx', '*.jks', '*.keystore', '*.ppk', '*.p8',
  'id_rsa', 'id_dsa', 'id_ecdsa', 'id_ed25519', 'id_rsa.*', 'id_ed25519.*', 'id_ecdsa.*',
  '.npmrc', '.pypirc', '.netrc', '_netrc', '.git-credentials', '.htpasswd', '.dockercfg', '.pgpass', '.my.cnf',
  'credentials.json', 'client_secret*.json', 'service-account*.json', 'serviceAccount*.json', 'service_account*.json',
  '*-credentials.json', '*firebase-adminsdk*.json',
  'secrets.json', 'secrets.yml', 'secrets.yaml', 'secrets.toml', 'secret.json', 'secret.yml', 'secret.yaml',
  '.secrets', '*.secret', '*.secrets', 'master.key',
  '*.tfvars', '*.tfvars.json', 'terraform.tfstate', 'terraform.tfstate.*',
  'kubeconfig', '*.kubeconfig',
  '.ssh/**', '.gnupg/**', '.aws/credentials', '.aws/config', '.kube/config', '.docker/config.json',
  '.config/gcloud/**', '.azure/**', '.config/gh/hosts.yml', '.terraform.d/credentials.tfrc.json',
];

export const SAFE_PATHS = [
  '.env.example', '.env.sample', '.env.template', '.env.dist', '.env.defaults', '.env.schema',
  '.env.*.example', '.env.*.sample', '.env.*.template', '.env.example.*',
  '*.example', '*.sample', '*.template', '*.example.*', '*.sample.*', '*.pub',
  '.ssh/known_hosts', '.ssh/known_hosts.old',
];

export function isSecretPath(p, ctx) {
  if (!p) return null;
  const cfg = ctx.cfg;
  const abs = resolvePath(p, ctx.cwd);
  const rel = relTo(abs, ctx.project) ?? abs.replace(/^\/+/, '');
  if (matchAny(cfg.secrets.allowPaths, rel) || matchAny(SAFE_PATHS, rel)) return null;
  return matchAny(SECRET_PATHS, rel) || matchAny(cfg.secrets.extraPaths, rel);
}

// Shell words that name a file: strips @ (curl -d @file), --flag=, quotes.
function pathCandidates(tok) {
  const out = [tok];
  if (tok.startsWith('@')) out.push(tok.slice(1));
  const eq = tok.indexOf('=');
  if (eq > 0) {
    out.push(tok.slice(eq + 1));
    if (tok[eq + 1] === '@') out.push(tok.slice(eq + 2));
  }
  return out.filter((t) => t && !/^https?:\/\//i.test(t) && t.length < 400);
}

const HARMLESS = new Set(['ls', 'll', 'stat', 'test', '[', '[[', 'touch', 'chmod', 'chown', 'chgrp', 'mkdir', 'du', 'file', 'wc', 'echo', 'printf', 'true', 'cd', 'pushd', 'basename', 'dirname', 'realpath', 'readlink', 'which', 'test-path', 'get-item', 'new-item', 'icacls', 'code', 'cursor', 'subl', 'idea', 'open', 'xdg-open', 'start']);
// Programs that use a key or env file without showing it.
const USERS = new Set(['source', '.', 'ssh', 'scp', 'sftp', 'ssh-add', 'ssh-keygen', 'ssh-copy-id', 'rsync', 'openssl', 'gpg', 'age', 'sops', 'dotenv', 'dotenvx', 'direnv', 'docker', 'docker-compose', 'podman', 'node', 'deno', 'bun', 'npm', 'pnpm', 'yarn', 'python', 'python3', 'uv', 'poetry', 'flask', 'uvicorn', 'gunicorn', 'rails', 'bundle', 'go', 'cargo', 'make', 'terraform', 'tofu', 'kubectl', 'helm', 'aws', 'gcloud', 'az', 'curl', 'wget', 'git-crypt', 'foreman', 'overmind', 'honcho', 'vercel', 'netlify', 'supabase', 'wrangler', 'firebase', 'npx']);
const SECRET_VAR = /(?:SECRET|TOKEN|PASSWORD|PASSWD|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY|CREDENTIAL)|(?:^|_)AUTH(?:_|$)/i;
const INTERPRETERS = new Set(['python', 'python3', 'node', 'deno', 'bun', 'ruby', 'perl', 'php']);

// True when echo/printf/printenv would print a variable whose name looks like a secret.
function printsSecretVar(verb, args) {
  if (verb === 'printenv') return args.some((a) => SECRET_VAR.test(a));
  for (const a of args) {
    for (const m of a.matchAll(/\$(?:env:)?\{?([A-Za-z_][A-Za-z0-9_]*)/gi)) {
      if (SECRET_VAR.test(m[1])) return true;
    }
  }
  return false;
}

// Files that "git add <args>" would really stage, according to git itself.
function wouldStage(args, cwd) {
  try {
    const r = spawnSync('git', ['add', '--dry-run', ...args], { cwd, encoding: 'utf8', timeout: 4000, windowsHide: true });
    if (r.status !== 0 || !r.stdout) return [];
    return r.stdout.split('\n').map((l) => /^add '(.+)'$/.exec(l.trim())).filter(Boolean).map((m) => m[1]);
  } catch {
    return [];
  }
}

function judgeShell(command, ctx) {
  const cfg = ctx.cfg;
  const L = (en, ja) => msg(cfg, en, ja);
  const results = [];
  const add = (decision, en, ja) => results.push({ decision, text: L(en, ja) });
  const segs = allSegments(command, { powershell: ctx.powershell });
  let movedDir = false;

  for (const seg of segs) {
    const c = commandOf(seg);
    const verb = c.verb;
    const args = c.args;
    const first = (args[0] || '').toLowerCase();

    // Dumping the whole environment.
    const bareEnv = seg.tokens.length && c.wrappers[c.wrappers.length - 1] === 'env' && !verb;
    const psEnv = ['get-childitem', 'gci', 'dir', 'ls'].includes(verb) && args.some((a) => /^env:\\?$/i.test(a));
    if (bareEnv || psEnv || (verb === 'printenv' && !args.length) || (verb === 'export' && first === '-p') ||
      (verb === 'set' && !args.length && !ctx.powershell) || (verb === 'declare' && /^-[xp]+$/.test(first) && args.length === 1)) {
      add('ask', 'This prints every environment variable, including any API keys loaded in your shell.', '環境変数を全部表示します。シェルに読み込んだAPIキーも出ます。');
    }
    if (['echo', 'printf', 'printenv', 'write-output', 'write-host'].includes(verb) && printsSecretVar(verb, args)) {
      add('ask', 'This prints the value of a variable that looks like a secret.', '秘密らしい変数の値を表示します。');
    }
    if (verb === 'cd' || verb === 'pushd' || verb === 'set-location') movedDir = true;

    // Commands whose whole purpose is to print a login token.
    const joined = [verb, ...args].join(' ').toLowerCase();
    if (/^(?:gh auth token|gh auth status .*(?:-t|--show-token)|gcloud auth (?:application-default )?print-(?:access|identity)-token|heroku auth:token|aws configure get \S*(?:secret|token)\S*|aws ecr get-login-password|az account get-access-token|vercel env pull|doctl auth token|npm token (?:list|create)|firebase login:ci|op read |op item get |security find-(?:generic|internet)-password .*-[gw]|pass show )/.test(joined)) {
      add('ask', 'This prints a login token or a stored password into the conversation.', 'ログイン用トークンや保存済みパスワードを会話に表示します。');
    }

    // "git add ." and friends: ask git which files it would stage.
    if (verb === 'git' && !movedDir && seg.depth === 0) {
      const gi = args.findIndex((a) => !a.startsWith('-'));
      if (gi >= 0 && args[gi].toLowerCase() === 'add' && !args.includes('--dry-run') && !args.includes('-n') && !args.slice(0, gi).length) {
        const staged = wouldStage(args.slice(gi + 1), ctx.cwd).filter((f) => isSecretPath(f, ctx));
        if (staged.length) {
          const list = staged.slice(0, 3).join(', ');
          add('deny', `This would put a secrets file into git (${list}). Add it to .gitignore first, then stage the other files.`, `秘密のファイル（${list}）を git に入れてしまいます。先に .gitignore に加えてから、他のファイルを追加してください。`);
          continue;
        }
      }
    }

    // Inline scripts that open a secrets file: python -c "open('.env')..."
    if (INTERPRETERS.has(verb)) {
      const ci = args.findIndex((a) => /^(?:-c|-e|-r|-p|--eval|--print|-pe|-ne)$/.test(a));
      const code = ci >= 0 ? args[ci + 1] || '' : '';
      for (const m of code.matchAll(/['"`]([^'"`\s]{1,200})['"`]/g)) {
        if (isSecretPath(m[1], ctx)) {
          add('ask', `This inline script opens a secrets file (${m[1]}). Make sure it does not print the values.`, `この一行スクリプトは秘密のファイル（${m[1]}）を開きます。値を表示しないか確かめてください。`);
          break;
        }
      }
    }

    // Redirects from or into a secrets file.
    for (const r of seg.redirs) {
      const hit = pathCandidates(r.target).map((t) => isSecretPath(t, ctx)).find(Boolean);
      if (!hit) continue;
      if (r.op.includes('>')) {
        add(cfg.secrets.writeAction, `This writes to a secrets file (${r.target}).`, `秘密のファイル（${r.target}）に書き込みます。`);
      } else {
        add(cfg.secrets.readAction, `This reads a secrets file (${r.target}).`, `秘密のファイル（${r.target}）を読みます。`);
      }
    }

    // Words in the command that name a secrets file.
    const hits = [];
    args.forEach((a, k) => {
      const prev = (args[k - 1] || '').toLowerCase();
      for (const cand of pathCandidates(a)) {
        if (isSecretPath(cand, ctx)) {
          hits.push({ arg: a, index: k, viaEnvFlag: /^--?(?:env-file|env_file|envfile|identity|key|cert|cacert|cert-file|key-file)$/.test(prev) || /^--?(?:env-file|env_file|envfile|key|cert)=/.test(a.toLowerCase()) || prev === '-i' });
          break;
        }
      }
    });
    if (/\/proc\/[^/]+\/environ/.test(seg.tokens.join(' '))) {
      add(cfg.secrets.readAction, 'This reads the environment of a running process, which holds its secrets.', '動いているプロセスの環境を読みます。そこに秘密が入っています。');
    }
    if (!hits.length) continue;
    const names = [...new Set(hits.map((h) => h.arg))].slice(0, 3).join(', ');

    if (verb === 'git') {
      const sub = (args.find((a) => !a.startsWith('-')) || '').toLowerCase();
      if (['add', 'commit', 'stage'].includes(sub)) {
        add('deny', `This would put a secrets file into git (${names}). Add it to .gitignore instead.`, `秘密のファイル（${names}）を git に入れてしまいます。.gitignore に加えてください。`);
      } else if (!['rm', 'check-ignore', 'ls-files', 'status', 'mv', 'update-index'].includes(sub)) {
        add(cfg.secrets.readAction, `This git command would show the contents of a secrets file (${names}).`, `この git コマンドは、秘密のファイル（${names}）の中身を表示します。`);
      }
      continue;
    }
    if (verb === 'rm' || verb === 'remove-item' || verb === 'del' || verb === 'shred' || verb === 'unlink') {
      add('ask', `This deletes a secrets file (${names}). Keys in it may not exist anywhere else.`, `秘密のファイル（${names}）を消します。中の鍵が他に残っていないかもしれません。`);
      continue;
    }
    if (verb === 'cp' || verb === 'mv' || verb === 'copy-item' || verb === 'move-item' || verb === 'install' || verb === 'ln') {
      const pos = args.map((a, k) => ({ a, k })).filter((x) => !x.a.startsWith('-'));
      const last = pos.length ? pos[pos.length - 1].k : -1;
      const onlyDestination = hits.every((h) => h.index === last) && pos.length >= 2;
      if (onlyDestination) {
        // Creating .env from .env.example is fine. Replacing an existing one is not.
        let exists = false;
        try {
          exists = fs.statSync(resolvePath(args[last], ctx.cwd)).isFile();
        } catch {
          exists = false;
        }
        if (exists) add('ask', `This overwrites an existing secrets file (${names}). Keys in it may not exist anywhere else.`, `既にある秘密のファイル（${names}）を上書きします。中の鍵が他に残っていないかもしれません。`);
        continue;
      }
      add(cfg.secrets.readAction, `This copies a secrets file to another place (${names}), where it is no longer protected.`, `秘密のファイル（${names}）を別の場所へ写します。写した先は守られません。`);
      continue;
    }
    if (HARMLESS.has(verb)) continue;
    // Changing a secrets file in place shows nothing, but it is still a write.
    if (verb === 'tee' || verb === 'truncate' || ((verb === 'sed' || verb === 'perl') && args.some((a) => /^-[A-Za-z]*i/.test(a) || a.startsWith('--in-place')))) {
      add(cfg.secrets.writeAction, `This changes a secrets file (${names}).`, `秘密のファイル（${names}）を書き換えます。`);
      continue;
    }
    // grep that only answers "is it there?" prints no values.
    if (['grep', 'egrep', 'fgrep', 'rg'].includes(verb) && args.some((a) => /^-[A-Za-z]*[qcl][A-Za-z]*$/.test(a) || ['--quiet', '--silent', '--count', '--files-with-matches'].includes(a))) continue;
    if (USERS.has(verb)) {
      if (verb === 'curl' || verb === 'wget') {
        const uploaded = hits.some((h) => h.arg.startsWith('@') || /=@/.test(h.arg) || /^(?:-T|--upload-file|--post-file|--body-file)$/.test(args[h.index - 1] || ''));
        if (uploaded) add('deny', `This would send a secrets file to a server (${names}).`, `秘密のファイル（${names}）をサーバーへ送ってしまいます。`);
        continue;
      }
      if (['scp', 'rsync', 'sftp'].includes(verb) && !hits.every((h) => h.viaEnvFlag)) {
        add('ask', `This copies a secrets file to another machine (${names}).`, `秘密のファイル（${names}）を別のマシンへ送ります。`);
      }
      continue;
    }
    add(cfg.secrets.readAction,
      `This command would show the contents of a secrets file (${names}). Do not read it. Ask the user for the variable names you need, or read the example file such as .env.example. To check that a variable is set without printing it: grep -q '^NAME=' FILE && echo set`,
      `このコマンドは、秘密のファイル（${names}）の中身を表示します。読まないでください。必要な変数名はユーザーに聞くか、.env.example などの見本を読んでください。値を出さずに変数の有無だけ調べるには: grep -q '^NAME=' FILE && echo set`);
  }
  return results;
}

async function main() {
  const cfg = loadConfig();
  if (!cfg.secrets.enabled) pass();
  const input = await readInput();
  const tool = input.tool_name || '';
  const ti = input.tool_input || {};
  const ctx = { cfg, cwd: toPosix(input.cwd || process.cwd()), project: projectDir(input), powershell: tool === 'PowerShell' };
  const L = (en, ja) => msg(cfg, en, ja);
  const rank = { ask: 1, deny: 2 };

  if (tool === 'Bash' || tool === 'PowerShell') {
    const results = judgeShell(typeof ti.command === 'string' ? ti.command : '', ctx).filter((r) => rank[r.decision]);
    if (!results.length) pass();
    const top = results.some((r) => r.decision === 'deny') ? 'deny' : 'ask';
    const seen = new Set();
    const text = results.filter((r) => r.decision === top).map((r) => r.text).filter((t) => !seen.has(t) && seen.add(t)).slice(0, 3).join(' ');
    preToolUse(top, text);
  }

  const filePath = ti.file_path || ti.notebook_path || '';

  if (tool === 'Read') {
    const hit = isSecretPath(filePath, ctx);
    if (hit && rank[cfg.secrets.readAction]) {
      preToolUse(cfg.secrets.readAction, L(
        `${filePath} is a secrets file (rule: ${hit}). Do not read it. Ask the user for the variable names you need, or read the example file such as .env.example.`,
        `${filePath} は秘密のファイルです（ルール: ${hit}）。読まないでください。必要な変数名はユーザーに聞くか、.env.example などの見本を読んでください。`));
    }
    pass();
  }

  if (tool === 'Grep' || tool === 'Glob') {
    const hit = isSecretPath(ti.path || '', ctx);
    const glob = String(ti.glob || (tool === 'Glob' ? '' : '') || '').replace(/^(?:\*\*\/)+/, '');
    const globHit = tool === 'Grep' && glob && (isSecretPath(glob.replace(/\*+$/, '') || glob, ctx) || /^\.env/.test(glob) || /\.(?:pem|key|p12|pfx)$/.test(glob));
    if (tool === 'Grep' && (hit || globHit) && rank[cfg.secrets.readAction]) {
      preToolUse(cfg.secrets.readAction, L('This search would print lines from a secrets file. Search the example file or the source code instead.', 'この検索は秘密のファイルの行を表示します。見本のファイルかソースコードを検索してください。'));
    }
    pass();
  }

  if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
    const hit = isSecretPath(filePath, ctx);
    if (hit) {
      if (rank[cfg.secrets.writeAction]) {
        preToolUse(cfg.secrets.writeAction, L(`This changes a secrets file (${filePath}).`, `秘密のファイル（${filePath}）を書き換えます。`));
      }
      pass();
    }
    if (cfg.secrets.scanContent && rank[cfg.secrets.contentAction]) {
      const texts = [ti.content, ti.new_string, ti.new_source, ...(Array.isArray(ti.edits) ? ti.edits.map((e) => e && e.new_string) : [])];
      for (const text of texts) {
        const name = findSecretValue(text);
        if (name) {
          preToolUse(cfg.secrets.contentAction, L(
            `The text you are writing contains what looks like a real key (${name}). Do not hard-code it. Read it from an environment variable and put only the variable name in the code.`,
            `書き込もうとしている内容に、本物の鍵らしい値（${name}）が入っています。コードに直接書かないでください。環境変数から読み、コードには変数名だけを書いてください。`));
        }
      }
    }
    pass();
  }
  pass();
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('guard-secrets.mjs')) {
  runGuard(main);
}
