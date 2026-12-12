# CLAUDE.md / AGENTS.md starter template

A free, fill-in-the-blanks instruction file for AI coding agents: Claude Code (`CLAUDE.md`), Codex CLI and other `AGENTS.md` tools, Cursor and GitHub Copilot.

日本語の説明は[下](#日本語)にあります。

It is written to stop the things coding agents do most often when they don't know your project's rules:

- editing files you never asked them to touch
- adding libraries you don't use
- rewriting the tests so they pass
- saying "done" without running anything

## Use it in 3 steps

1. Copy [`templates/CLAUDE.md`](templates/CLAUDE.md) into the root of your repository.
2. Fill in the `[ ]` placeholders and delete the lines you don't need.
3. Save it under the name your tool reads.

| Tool | File |
|---|---|
| Claude Code | `CLAUDE.md` (or `.claude/CLAUDE.md`) |
| Codex CLI and other AGENTS.md tools | `AGENTS.md` |
| GitHub Copilot | `.github/copilot-instructions.md` |
| Cursor | a project rules file under `.cursor/rules/` |

File names and locations change with tool updates, so check your tool's docs.

## Three tips

- **Keep it short.** The file is loaded in every session. Claude Code's docs suggest staying under 200 lines; this template is about 50.
- **Write "do this instead", not only "don't".** "Don't rewrite many files at once → split the work and check each piece" is followed more reliably than a bare ban.
- **Add one line each time the AI repeats a mistake.** That works better than trying to write the perfect file on day one.

## Also here

- [`prompts/investigate-only.md`](prompts/investigate-only.md): a request prompt that makes the agent find the cause of a problem without changing any code yet.

## Want the rest?

The full kit adds 4 project-type templates (web frontend, Python scripts and APIs, Android/Kotlin, browser games), 8 request prompts (new feature, bug fix, investigate only, refactor, add tests, review, plan only, handoff notes), a 5-minute review checklist for AI-written code and 10 tips for saving usage. English and Japanese editions are both included.

**[CLAUDE.md & AGENTS.md Template Kit on Gumroad ($12)](https://bachiko4.gumroad.com/l/eodnuv)**

## 日本語

AIコーディングエージェント向けの、空欄を埋めるだけで使える無料の指示ファイルです。Claude Code（`CLAUDE.md`）、Codex CLI など `AGENTS.md` 対応ツール、Cursor、GitHub Copilot で使えます。

使い方は3ステップです。

1. [`templates/CLAUDE.ja.md`](templates/CLAUDE.ja.md) をリポジトリ直下にコピーします。
2. 【 】を埋め、不要な行を消します。
3. お使いのツールが読む名前（上の表）で保存します。

原因だけを調べさせる依頼プロンプトは [`prompts/investigate-only.md`](prompts/investigate-only.md) にあります。

種類別テンプレート4種、依頼プロンプト8種、確認リスト、使用量を抑えるコツをまとめた完全版（英語版と日本語版を同梱）は、**[Gumroad（12ドル）](https://bachiko4.gumroad.com/l/eodnuv)** で販売しています。

## License

The files in this repository are released under the [MIT License](LICENSE).

This is an independent project and is not affiliated with any AI tool maker. Tool names are trademarks of their respective owners. Made with AI assistance.
