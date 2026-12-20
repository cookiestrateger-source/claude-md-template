# CLAUDE.md / AGENTS.md starter template

A free, fill-in-the-blanks instruction file for AI coding agents: Claude Code (`CLAUDE.md`), Codex and other `AGENTS.md` tools, Grok Build (formerly Cursor), GitHub Copilot and Gemini CLI.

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
| Codex | `AGENTS.md` |
| Grok Build (formerly Cursor) | `AGENTS.md`, or a `.mdc` rule under `.cursor/rules/` |
| GitHub Copilot | `.github/copilot-instructions.md` (some Copilot surfaces also read `AGENTS.md`) |
| Gemini CLI | `GEMINI.md` (or `AGENTS.md` after a setting) |

File names and locations change with tool updates, so check your tool's docs.

## One file for every tool

Using more than one tool? Keep the rules in a single `AGENTS.md` and let each tool read it. [`guides/one-file-for-every-tool.md`](guides/one-file-for-every-tool.md) shows the one small file or setting each tool needs, checked against the official docs in December 2026 (after Cursor became Grok Build).

## Three tips

- **Keep it short.** The file is loaded in every session. Claude Code's docs suggest staying under 200 lines; this template is about 50.
- **Write "do this instead", not only "don't".** "Don't rewrite many files at once → split the work and check each piece" is followed more reliably than a bare ban.
- **Add one line each time the AI repeats a mistake.** That works better than trying to write the perfect file on day one.

## Also here

- [`examples/AGENTS.example.md`](examples/AGENTS.example.md): the template filled in for a small web app, so you can see how short the file should be.
- [`prompts/investigate-only.md`](prompts/investigate-only.md): a request prompt that makes the agent find the cause of a problem without changing any code yet.
- [stay-inside-the-request](https://github.com/cookiestrateger-source/stay-inside-the-request): one more rule for the same file, with a measurement. On one small task, 5 runs each, the runs that changed files outside the request went from 5 of 5 to 0 of 5. The test setup is in that repo, so you can re-run it.
- **[hooks/guard-secrets](hooks/guard-secrets/)**: a free Claude Code hook that helps keep `.env` and keys out of the conversation (135 automated checks, written by the hook's author).
- [hooks/incident-commands-2026-12.md](hooks/incident-commands-2026-12.md): commands quoted in 32 public AI-agent incident reports, given (not run) to the three hooks in my paid pack. guard-bash let 25 through, asked on 5 and denied 2; 14 of the 32 reports were about Claude Code. pass does not mean safe. A small measurement made with AI assistance, with every line that passed.

## Want the rest?

The full kit adds 4 project-type templates (web frontend, Python scripts and APIs, Android/Kotlin, browser games), 8 request prompts (new feature, bug fix, investigate only, refactor, add tests, review, plan only, handoff notes), a 5-minute review checklist for AI-written code and 10 tips for saving usage. English and Japanese editions are both included.

**[CLAUDE.md & AGENTS.md Template Kit on Gumroad ($12)](https://bachiko4.gumroad.com/l/eodnuv)**

I also make and sell the **[AI Coding Guardrails & Automation Pack ($19)](https://bachiko4.gumroad.com/l/ai-coding-guardrails)**: tested hooks, slash-command skills and subagents for Claude Code.

## 日本語

AIコーディングエージェント向けの、空欄を埋めるだけで使える無料の指示ファイルです。Claude Code（`CLAUDE.md`）、Codex など `AGENTS.md` 対応ツール、Grok Build（旧Cursor）、GitHub Copilot、Gemini CLI で使えます。

使い方は3ステップです。

1. [`templates/CLAUDE.ja.md`](templates/CLAUDE.ja.md) をリポジトリ直下にコピーします。
2. 【 】を埋め、不要な行を消します。
3. お使いのツールが読む名前（上の表）で保存します。

複数のツールを使うなら、ルールを `AGENTS.md` 1枚にまとめて各ツールに読ませる方法を [`guides/one-file-for-every-tool.ja.md`](guides/one-file-for-every-tool.ja.md) にまとめています（2026年12月に公式ドキュメントで確認）。

原因だけを調べさせる依頼プロンプトは [`prompts/investigate-only.md`](prompts/investigate-only.md) にあります。

ルールを1つ足すと、AIが頼んでいないファイルを変える回がどう変わるかを測ったサンプルは [stay-inside-the-request](https://github.com/cookiestrateger-source/stay-inside-the-request) にあります。1つの小さな課題で各5回、5回中5回が5回中0回になりました。測定一式も入っています。

`.env` や鍵を会話に入りにくくする、無料の Claude Code フックは [hooks/guard-secrets](hooks/guard-secrets/) にあります（作者が書いた自動の確認135件つき）。

AIエージェントの事故の公開報告32件に出てくる命令を、実行せずに有料のパックのフック3つへ渡した結果は [hooks/incident-commands-2026-12.ja.md](hooks/incident-commands-2026-12.ja.md) にあります。guard-bash は25件を通し、5件で確認を求め、2件を止めました（32件のうち Claude Code の報告は14件）。pass は安全という意味ではありません。通した行も全部載せた、AIを使って作った小さな測定です。

種類別テンプレート4種、依頼プロンプト8種、確認リスト、使用量を抑えるコツをまとめた完全版（英語版と日本語版を同梱）は、**[Gumroad（12ドル）](https://bachiko4.gumroad.com/l/eodnuv)** で販売しています。

Claude Code 用のフック、スキル、サブエージェントをまとめた **[AI Coding Guardrails & Automation Pack（19ドル）](https://bachiko4.gumroad.com/l/ai-coding-guardrails)** も、私が作って販売しています。

## License

The files in this repository are released under the [MIT License](LICENSE).

This is an independent project and is not affiliated with any AI tool maker. Tool names are trademarks of their respective owners. Made with AI assistance.
