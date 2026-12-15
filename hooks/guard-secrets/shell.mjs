// shell.mjs - a small shell command reader for the guard hooks.
// It splits a command line into simple commands so that
// "echo ok && rm -rf /" is judged part by part. It is not a full shell
// parser: when in doubt the guards ask instead of guessing.

const OPS3 = ['<<<', '&>>', '<<-'];
const OPS2 = ['&&', '||', ';;', '|&', '>>', '<<', '&>', '>&', '<&', '>|', '<>'];
const SEPARATORS = new Set(['&&', '||', ';', ';;', '|', '|&', '&', '\n', '(', ')']);
const REDIRS = new Set(['>', '>>', '<', '<<<', '&>', '&>>', '>&', '<&', '>|', '<>']);

function isSpace(ch) {
  return ch === ' ' || ch === '\t' || ch === '\r';
}

// Returns the index just after the bracket that closes the one at `start`.
function matchParen(s, start) {
  let depth = 0;
  for (let i = start; i < s.length; i++) {
    const ch = s[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === "'") {
      const j = s.indexOf("'", i + 1);
      if (j === -1) return s.length;
      i = j;
      continue;
    }
    if (ch === '"') {
      i++;
      while (i < s.length && s[i] !== '"') {
        if (s[i] === '\\') i++;
        i++;
      }
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return s.length;
}

function newSegment() {
  return { tokens: [], quoted: [], redirs: [], subs: [], heredocs: [], op: '', raw: '' };
}

// parseShell(command, { powershell }) -> array of segments.
// segment: { tokens, quoted, redirs:[{op,target}], subs:[text], heredocs:[text], op, raw }
export function parseShell(command, opts = {}) {
  const s = String(command || '');
  const ps = !!opts.powershell;
  const segments = [];
  let seg = newSegment();
  let segStart = 0;
  let cur = '';
  let curQuoted = false;
  let hasCur = false;
  let pendingRedir = null;
  const pendingHeredocs = [];

  const pushToken = () => {
    if (!hasCur) return;
    if (pendingRedir) {
      if (pendingRedir.heredoc) pendingHeredocs.push({ delim: cur, strip: pendingRedir.op === '<<-', seg });
      else seg.redirs.push({ op: pendingRedir.op, target: cur });
      pendingRedir = null;
    } else {
      seg.tokens.push(cur);
      seg.quoted.push(curQuoted);
    }
    cur = '';
    curQuoted = false;
    hasCur = false;
  };

  const endSegment = (op, i) => {
    pushToken();
    pendingRedir = null;
    seg.op = op;
    seg.raw = s.slice(segStart, i).trim();
    if (seg.tokens.length || seg.redirs.length || seg.subs.length) segments.push(seg);
    seg = newSegment();
  };

  let i = 0;
  while (i < s.length) {
    const ch = s[i];

    if (ch === '\n') {
      endSegment('\n', i);
      i++;
      // Heredoc bodies start on the line after the command.
      while (pendingHeredocs.length) {
        const h = pendingHeredocs.shift();
        const lines = [];
        let done = false;
        while (i < s.length && !done) {
          let j = s.indexOf('\n', i);
          if (j === -1) j = s.length;
          const line = s.slice(i, j);
          i = Math.min(j + 1, s.length);
          const cmp = h.strip ? line.replace(/^\t+/, '') : line;
          if (cmp.trim() === h.delim) done = true;
          else lines.push(line);
        }
        h.seg.heredocs.push(lines.join('\n'));
      }
      segStart = i;
      continue;
    }

    if (isSpace(ch)) {
      pushToken();
      i++;
      continue;
    }

    if (ch === '\\' && !ps) {
      if (s[i + 1] === '\n') {
        i += 2;
        continue;
      }
      if (i + 1 < s.length) {
        cur += s[i + 1];
        hasCur = true;
        i += 2;
        continue;
      }
      i++;
      continue;
    }

    if (ch === '`' && ps) {
      // PowerShell escape character.
      if (i + 1 < s.length) {
        cur += s[i + 1];
        hasCur = true;
      }
      i += 2;
      continue;
    }

    if (ch === "'") {
      let j = s.indexOf("'", i + 1);
      if (j === -1) j = s.length;
      cur += s.slice(i + 1, j);
      hasCur = true;
      curQuoted = true;
      i = j + 1;
      continue;
    }

    if (ch === '"') {
      hasCur = true;
      curQuoted = true;
      i++;
      while (i < s.length && s[i] !== '"') {
        if (s[i] === '\\' && !ps && i + 1 < s.length) {
          if ('"\\$`\n'.includes(s[i + 1])) {
            if (s[i + 1] !== '\n') cur += s[i + 1];
            i += 2;
            continue;
          }
          cur += s[i];
          i++;
          continue;
        }
        if (s[i] === '`' && ps && i + 1 < s.length) {
          cur += s[i + 1];
          i += 2;
          continue;
        }
        if (s[i] === '$' && s[i + 1] === '(') {
          const end = matchParen(s, i + 1);
          seg.subs.push(s.slice(i + 2, end - 1));
          cur += s.slice(i, end);
          i = end;
          continue;
        }
        if (s[i] === '`' && !ps) {
          let j = s.indexOf('`', i + 1);
          if (j === -1) j = s.length;
          seg.subs.push(s.slice(i + 1, j));
          cur += s.slice(i, j + 1);
          i = j + 1;
          continue;
        }
        cur += s[i];
        i++;
      }
      i++;
      continue;
    }

    if ((ch === '$' || ch === '<' || ch === '>') && s[i + 1] === '(') {
      const end = matchParen(s, i + 1);
      seg.subs.push(s.slice(i + 2, end - 1));
      cur += s.slice(i, end);
      hasCur = true;
      i = end;
      continue;
    }

    if (ch === '`' && !ps) {
      let j = s.indexOf('`', i + 1);
      if (j === -1) j = s.length;
      seg.subs.push(s.slice(i + 1, j));
      cur += s.slice(i, j + 1);
      hasCur = true;
      i = j + 1;
      continue;
    }

    if (ch === '#' && !hasCur && !ps) {
      let j = s.indexOf('\n', i);
      if (j === -1) j = s.length;
      i = j;
      continue;
    }

    // Operators.
    const three = s.slice(i, i + 3);
    const two = s.slice(i, i + 2);
    let op = null;
    if (OPS3.includes(three)) op = three;
    else if (OPS2.includes(two)) op = two;
    else if (';|&<>()'.includes(ch)) op = ch;

    if (op) {
      // A number glued to a redirect, as in 2>file, belongs to the redirect.
      const fdPrefix = (op[0] === '>' || op[0] === '<' || op === '&>' || op === '&>>') && hasCur && /^\d+$/.test(cur) && !curQuoted;
      if (fdPrefix) {
        cur = '';
        hasCur = false;
      }
      if (op === '<<' || op === '<<-') {
        pushToken();
        pendingRedir = { op, heredoc: true };
        i += op.length;
        continue;
      }
      if (REDIRS.has(op)) {
        pushToken();
        // "2>&1" style: the target is a file descriptor, not a file.
        if ((op === '>&' || op === '<&') && /^[\d-]/.test(s.slice(i + op.length))) {
          let j = i + op.length;
          while (j < s.length && /[\d-]/.test(s[j])) j++;
          i = j;
          continue;
        }
        pendingRedir = { op };
        i += op.length;
        continue;
      }
      if (SEPARATORS.has(op)) {
        endSegment(op === '(' || op === ')' || op === ';;' ? ';' : op, i);
        i += op.length;
        segStart = i;
        continue;
      }
    }

    cur += ch;
    hasCur = true;
    i++;
  }
  endSegment('', s.length);
  return segments;
}

const WRAPPERS = {
  sudo: ['-u', '-g', '-h', '-p', '-C', '-D', '-R', '-T', '-U', '-r', '-t'],
  doas: ['-u', '-C'],
  env: ['-u', '-C', '-S'],
  command: [],
  builtin: [],
  exec: ['-a'],
  nohup: [],
  time: ['-f', '-o'],
  nice: ['-n'],
  ionice: ['-c', '-n', '-p'],
  stdbuf: ['-i', '-o', '-e'],
  timeout: ['-s', '-k'],
  xargs: ['-n', '-I', '-P', '-L', '-d', '-s', '-E', '-a'],
  setsid: [],
  caffeinate: ['-t', '-w'],
  watch: ['-n', '-d'],
  busybox: [],
  npx: [],
  pnpx: [],
  bunx: [],
};

const KEYWORDS = new Set(['if', 'then', 'else', 'elif', 'do', 'while', 'until', '!', '{', '}', 'fi', 'done']);

export function baseName(tok) {
  return String(tok || '')
    .replace(/\\/g, '/')
    .split('/')
    .pop()
    .replace(/\.(exe|cmd|bat|ps1)$/i, '')
    .toLowerCase();
}

// Finds the program a segment really runs, looking through sudo, env,
// xargs and similar wrappers.
export function commandOf(seg) {
  const toks = seg.tokens.slice();
  const env = {};
  let sudo = false;
  const wrappers = [];
  let i = 0;
  const skipAssign = () => {
    while (i < toks.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(toks[i]) && !seg.quoted[i]) {
      const eq = toks[i].indexOf('=');
      env[toks[i].slice(0, eq)] = toks[i].slice(eq + 1);
      i++;
    }
  };
  // "then rm -rf x", "do rm ...", "! cmd", "{ cmd; }": the keyword is not the program.
  while (i < toks.length && !seg.quoted[i] && KEYWORDS.has(toks[i])) i++;
  skipAssign();
  for (let guard = 0; guard < 8 && i < toks.length; guard++) {
    const name = baseName(toks[i]);
    if (!(name in WRAPPERS)) break;
    if (name === 'npx' || name === 'pnpx' || name === 'bunx') {
      wrappers.push(name);
      i++;
      while (i < toks.length && toks[i].startsWith('-')) i++;
      break;
    }
    wrappers.push(name);
    if (name === 'sudo' || name === 'doas') sudo = true;
    const valueFlags = WRAPPERS[name];
    i++;
    while (i < toks.length && toks[i].startsWith('-')) {
      const takesValue = valueFlags.includes(toks[i]);
      i++;
      if (takesValue) i++;
    }
    if (name === 'timeout' && i < toks.length && /^[\d.]+[smhd]?$/.test(toks[i])) i++;
    if (name === 'env') skipAssign();
  }
  const verb = i < toks.length ? baseName(toks[i]) : '';
  return { verb, args: toks.slice(i + 1), env, sudo, wrappers, index: i };
}

const SHELLS = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'fish', 'ash', 'pwsh', 'powershell', 'cmd']);

// Returns extra command texts hidden inside a segment: $(...) parts,
// the string given to "sh -c", eval, ssh, and heredocs fed to a shell.
export function nestedCommands(seg) {
  const nested = [...seg.subs];
  const toks = seg.tokens;
  for (let i = 0; i < toks.length; i++) {
    const name = baseName(toks[i]);
    if (SHELLS.has(name)) {
      for (let j = i + 1; j < toks.length; j++) {
        const t = toks[j];
        if (/^-[A-Za-z]*c$/.test(t) || /^-(c|command|encodedcommand)$/i.test(t) || /^\/[ck]$/i.test(t)) {
          if (j + 1 < toks.length) nested.push(toks.slice(j + 1).join(' '));
          break;
        }
        if (!t.startsWith('-')) break;
      }
      for (const body of seg.heredocs) nested.push(body);
      for (const r of seg.redirs) if (r.op === '<<<') nested.push(r.target);
    }
    if (name === 'eval' && i + 1 < toks.length) nested.push(toks.slice(i + 1).join(' '));
    if (name === 'ssh') {
      // ssh [options] host command...
      let j = i + 1;
      const valueFlags = ['-i', '-p', '-l', '-o', '-F', '-J', '-L', '-R', '-D', '-b', '-c', '-E', '-e', '-m', '-O', '-Q', '-S', '-W', '-w', '-B', '-I'];
      while (j < toks.length && toks[j].startsWith('-')) j += valueFlags.includes(toks[j]) ? 2 : 1;
      if (j + 1 < toks.length) nested.push(toks.slice(j + 1).join(' '));
    }
  }
  return nested;
}

// Flattens a command and everything nested inside it into one list.
export function allSegments(command, opts = {}, depth = 0) {
  const result = [];
  if (depth > 4) return result;
  const segs = parseShell(command, opts);
  for (let k = 0; k < segs.length; k++) {
    const seg = segs[k];
    seg.depth = depth;
    seg.next = segs[k + 1] || null;
    result.push(seg);
    for (const inner of nestedCommands(seg)) {
      result.push(...allSegments(inner, opts, depth + 1));
    }
  }
  return result;
}
