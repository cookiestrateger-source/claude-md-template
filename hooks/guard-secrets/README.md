# guard-secrets: help keep `.env` and keys out of your AI agent's conversation

**The problem:** a coding agent reads `.env` (or a key file) to "check the config", and the values end up in the conversation, its logs and transcripts.

**What this does:** a small Claude Code hook (Node.js, no dependencies) that runs before file reads, searches, edits and shell commands (the tools named in the matcher below) and answers in one of three ways: **deny**, **ask** you first, or **pass**.

Runs before file reads, searches, edits and shell commands. It helps keep secrets out of the conversation (and so out of logs and transcripts).

- **Reading a secrets file is denied**: `.env`, `.env.local`, `*.pem`, `id_rsa`, `credentials.json`, `~/.ssh/`, `~/.aws/credentials`, `.npmrc`, `*.tfvars` and similar. Through the Read tool, through Grep, and through the shell (`cat`, `head`, `less`, `grep`, `git show`, `cp` to another place, upload with `curl`).
- **Example files are fine**: `.env.example`, `.env.sample`, `*.template`, `*.pub`.
- **Checking without reading is fine**: `grep -q '^API_KEY=' .env && echo set` passes, because it prints nothing from the file. Claude is told about this form when a shell read is denied.
- **Writing a secrets file asks first.** Overwriting or deleting an existing one from the shell asks too. `cp .env.example .env` when there is no `.env` yet passes.
- **`git add .` is denied when it would stage a secrets file.** The guard asks git itself (`git add --dry-run`), so it follows your `.gitignore` exactly. `git add -f .env` is denied too.
- **Pasting a real key into code is denied.** When an edit contains what looks like a live key (AWS, GitHub, Stripe, Google, Anthropic, OpenAI, Slack, npm, SendGrid, Twilio, or a private key block), the edit is stopped. Placeholders such as `sk_live_xxxxxxxx` and `AKIAIOSFODNN7EXAMPLE` are recognised and allowed.
- **Printing secrets asks first**: `env`, `printenv`, `echo $API_KEY`, `gh auth token`, `aws configure get aws_secret_access_key` and similar.

## Install (about a minute)

1. Copy this folder into your project as `.claude/hooks/guard-secrets/` (the four files `guard-secrets.mjs`, `lib.mjs`, `shell.mjs`, `guard.config.json`, plus `tests/` if you want to run the checks).
2. Add this to `.claude/settings.json` (merge it if you already have hooks):

```json
{
  "hooks": {
    "PreToolUse": [
      { "matcher": "Bash|PowerShell|Read|Grep|Glob|Edit|Write|MultiEdit|NotebookEdit",
        "hooks": [ { "type": "command", "command": "node",
                     "args": ["${CLAUDE_PROJECT_DIR}/.claude/hooks/guard-secrets/guard-secrets.mjs"],
                     "onFailure": "block", "timeout": 15 } ] }
    ]
  }
}
```

3. Run the checks once: `node .claude/hooks/guard-secrets/tests/run-tests.mjs`

Requires Node.js 18 or newer and Claude Code v2.1.295 or later (the `onFailure` setting needs that version). Tune it in `guard.config.json` (section `secrets`).

## The checks

`node tests/run-tests.mjs` feeds the hook the same JSON Claude Code would send, in a throw-away project, and compares the answer. **135 checks: 53 expect deny, 20 expect ask, 62 expect pass** (the pass cases make sure ordinary work is not interrupted). On Linux with Node 22 all 135 pass.

Four of the checks use `git`; without `git`, 131 run. The test file still holds cases for two guards that are not in this folder; they are removed before the run.

These checks were written by the same person who wrote the hook. They show the hook does what it was built to do. They are not a measure of how many real-world mistakes it would stop.

## What it does not catch

Items 1 to 4 are copied from the limits chapter of the guide that comes with the paid pack (the ones that apply to this hook). Items 5 to 7 are limits of this hook itself:

1. **It is not a sandbox.** The guards read the text of a command before it runs and stop the forms they know. They cannot see what a program does once it is running. A script file that deletes things, a build step, a Makefile target or a package's install script is not inspected. For real isolation use a container, a virtual machine or Claude Code's own sandbox, together with this hook.
2. **Code inside an interpreter is mostly invisible.** `python -c "import shutil; shutil.rmtree('/')"` is not caught: the guard does not understand Python. The secrets guard does notice when such a one-liner names a secrets file, and asks.
3. **Secrets in files with ordinary names are not recognised.** The secrets guard goes by file name and by the shape of well-known keys. A password in `config.yml`, or a key format it does not know, passes. Add such files to `secrets.extraPaths`.
4. **A search across the whole project relies on your `.gitignore`.** Claude's search tool skips ignored files. If `.env` is not ignored, a project-wide search can show lines from it. Keep `.env` in `.gitignore` (the guard reminds you when you `git add` it).

5. **Only literal file names are matched.** `cat .en*`, a path held in a variable, or a symlink to a secrets file is not recognised. Reading a bare directory such as `~/.ssh` is not matched either.
6. **Programs that are given a secrets file by name are let through.** `node`, `python`, `npm`, `make`, `docker`, `source` or `ssh` commands that name `.env` pass, because loading `.env` is their normal job. What they print is not inspected.
7. **The `git add` check has gaps.** It is skipped after a `cd` in the same command, for `git -C <dir> add .`, and for `git stage .` and `git commit -a`. If `git` itself fails, the command is allowed.

It is not a sandbox. Keep `.env` in `.gitignore`, keep backups, and do not give an AI tool credentials it does not need.

## License

MIT, like the rest of this repository.

This is an independent project. It is not affiliated with or endorsed by Anthropic or by any other company named here. Product names are trademarks of their owners.

---

I make and sell the full set, with the shell-command guard, the edit guard and the automation hooks: [AI Coding Guardrails & Automation Pack ($19)](https://bachiko4.gumroad.com/l/ai-coding-guardrails)
