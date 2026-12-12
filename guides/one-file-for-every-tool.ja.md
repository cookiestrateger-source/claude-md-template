# 1つのルールファイルを全部のAIコーディングツールに読ませる

2026年12月13日に、各ツールの公式ドキュメントと照らして確認しました。仕様はよく変わるので、細かい点はリンク先で確かめてください。

## 結論

ルールはリポジトリ直下の `AGENTS.md` 1枚にまとめます。多くのツールはそのまま読み、残りは小さなファイルか設定を1つ足すだけです。

| ツール | `AGENTS.md` を読むか | 足すもの |
|---|---|---|
| Codex | 読む | なし |
| Grok Build（旧Cursor） | 読む（Agents Window と Terminal UI の両方） | なし |
| Claude Code | `CLAUDE.md` が無いプロジェクトでは読む（v2.1.277以降） | `CLAUDE.md` も置くなら、中に `@AGENTS.md` と1行書く |
| GitHub Copilot | クラウドエージェント、Copilot CLI、VS Code の Copilot Chat は読む | ほかの画面でも使うなら `.github/copilot-instructions.md` に同じ内容を置く |
| Gemini CLI | 設定すれば読む | `settings.json` の `context.fileName` に `AGENTS.md` を足す |

## Codex

- プロジェクトのルート（ふつうは Git のルート）から作業中のフォルダまでの `AGENTS.md` を、1フォルダにつき1つまで読みます。作業中のフォルダに近いファイルが優先されます。
- 合計サイズが `project_doc_max_bytes`（既定は 32 KiB）に達すると、それ以上は読み込みません。短いほうが安全です。
- 公式: <https://learn.chatgpt.com/codex/agent-configuration/agents-md>

## Grok Build（旧Cursor）

Cursor は2026年11月30日に Grok Build に名前が変わりました。フォルダ名は変わっていません。

- プロジェクト直下とサブフォルダの `AGENTS.md` は、Agents Window と Terminal UI の両方が読みます。より深い場所のファイルが優先されます。
- `.cursor/rules/` のプロジェクトルールは、フロントマター付きの `.mdc` でなければいけません。効くのは Agents Window だけです。毎回適用したいルールは、次のように始めます。

  ```
  ---
  alwaysApply: true
  ---
  ```

- Terminal UI は `.mdc` を読みません。読むのは `.grok/rules/` の `*.md` と、互換のための `.cursor/rules/`・`.claude/rules/` の `*.md` です。
- 両方に同じルールをコピーなしで効かせたいなら、`AGENTS.md` が簡単です。公式はルールを500行未満にするよう勧めています。
- 公式: <https://docs.grok.com/build/agents-window/rules>

## Claude Code

- セッションの開始時に毎回 `./CLAUDE.md` か `./.claude/CLAUDE.md` を読みます。
- v2.1.277 以降は、`CLAUDE.md` が無いプロジェクトでは `AGENTS.md` をそのまま読みます。
- 両方あるときは、既定では `CLAUDE.md` だけが読まれます。1つのファイルを共有するには、`CLAUDE.md` を次の1行にします。

  ```
  @AGENTS.md
  ```

- 公式の目安は1ファイル200行未満です。
- 公式: <https://code.claude.com/docs/en/memory>

## GitHub Copilot

- リポジトリ全体の指示は `.github/copilot-instructions.md` に置きます。Copilot のいちばん多くの画面が読むファイルです。
- `AGENTS.md` はリポジトリのどこに置いてもよく、ディレクトリツリーでいちばん近いものが優先されます。クラウドエージェント、Copilot CLI、VS Code の Copilot Chat が読みます。
- GitHub.com の Copilot Chat など、`AGENTS.md` を読まない画面もあります。そこでも使うなら、同じ内容を `.github/copilot-instructions.md` にも置きます。
- 公式: <https://docs.github.com/en/copilot/reference/custom-instructions-support>

## Gemini CLI

- 既定のファイル名は `GEMINI.md` です。`settings.json` で名前を変えたり、複数にしたりできます。

  ```json
  {
    "context": {
      "fileName": ["AGENTS.md", "GEMINI.md"]
    }
  }
  ```

- 公式: <https://geminicli.com/docs/cli/gemini-md/>

## ファイルに書く中身

このリポジトリの [`templates/CLAUDE.ja.md`](../templates/CLAUDE.ja.md) を `AGENTS.md` という名前で保存して使ってください。記入例は [`examples/AGENTS.example.md`](../examples/AGENTS.example.md) にあります（英語）。
