# One rules file for every AI coding tool

Checked against each tool's official docs on December 12, 2026. These tools change often, so follow the links before you rely on a detail.

## The short version

Keep your rules in one `AGENTS.md` at the root of the repository. Most tools read it as it is, and the rest need one small file or setting.

| Tool | Reads `AGENTS.md`? | What to add |
|---|---|---|
| Codex | Yes | Nothing |
| Grok Build (formerly Cursor) | Yes, in both the Agents Window and the Terminal UI | Nothing |
| Claude Code | Yes, when the project has no `CLAUDE.md` (v2.1.277 or later) | If you also keep a `CLAUDE.md`, put the line `@AGENTS.md` in it |
| GitHub Copilot | The cloud agent, Copilot CLI and Copilot Chat in VS Code do | For other Copilot surfaces, copy the rules to `.github/copilot-instructions.md` |
| Gemini CLI | Only after a setting | Add `AGENTS.md` to `context.fileName` in `settings.json` |

## Codex

- Codex reads `AGENTS.md` from the project root (usually the Git root) down to the folder you are working in, at most one file per folder. Files closer to your working folder take precedence.
- It stops adding files once their combined size reaches `project_doc_max_bytes`, which is 32 KiB by default. A short file is safer.
- Docs: <https://learn.chatgpt.com/codex/agent-configuration/agents-md>

## Grok Build (formerly Cursor)

Cursor was renamed Grok Build on November 30, 2026. The folder names did not change.

- `AGENTS.md` in the project root and in subfolders is read by both the Agents Window and the Terminal UI. More specific (nested) files take precedence.
- Project rules under `.cursor/rules/` must use the `.mdc` extension with frontmatter. They drive the Agents Window only. A rule that should apply in every session starts like this:

  ```
  ---
  alwaysApply: true
  ---
  ```

- The Terminal UI does not read `.mdc` files. It reads `*.md` files in `.grok/rules/`, and also in `.cursor/rules/` and `.claude/rules/` for compatibility.
- So if you want the same rules on both surfaces with no copies, `AGENTS.md` is the simple choice. The docs suggest keeping rules under 500 lines.
- Docs: <https://docs.grok.com/build/agents-window/rules>

## Claude Code

- Claude Code reads `./CLAUDE.md` or `./.claude/CLAUDE.md` at the start of every session.
- From v2.1.277 it reads `AGENTS.md` directly when the project has no `CLAUDE.md`.
- If both files exist, only `CLAUDE.md` is loaded by default. To share one file, make `CLAUDE.md` a single line:

  ```
  @AGENTS.md
  ```

- The docs suggest staying under 200 lines per file.
- Docs: <https://code.claude.com/docs/en/memory>

## GitHub Copilot

- Repository-wide instructions live in `.github/copilot-instructions.md`. This is the file that the widest range of Copilot surfaces reads.
- `AGENTS.md` files can be stored anywhere in the repository, and the nearest one in the directory tree takes precedence. The cloud agent, Copilot CLI and Copilot Chat in VS Code read them.
- Other surfaces, such as Copilot Chat on GitHub.com, do not read `AGENTS.md`, so keep a copy of your rules in `.github/copilot-instructions.md` if you use them.
- Docs: <https://docs.github.com/en/copilot/reference/custom-instructions-support>

## Gemini CLI

- The default context file is `GEMINI.md`. You can change the name, or give a list, in `settings.json`:

  ```json
  {
    "context": {
      "fileName": ["AGENTS.md", "GEMINI.md"]
    }
  }
  ```

- Docs: <https://geminicli.com/docs/cli/gemini-md/>

## What to put in the file

Start from [`templates/CLAUDE.md`](../templates/CLAUDE.md) in this repository and save it as `AGENTS.md`. A filled-in example is in [`examples/AGENTS.example.md`](../examples/AGENTS.example.md).
