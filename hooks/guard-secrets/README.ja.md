# guard-secrets: `.env` や鍵を、AIエージェントの会話に入りにくくする

**困りごと:** コーディングエージェントが「設定を確かめる」ために `.env`（や鍵のファイル）を読み、その値が会話とそのログや記録に残る。

**これがすること:** Claude Code のフック1つ（Node.js、依存なし）。ファイルの読み取り・検索・編集・シェルコマンド（下の設定の matcher に並べたツール）の前に動き、**拒否する**・**先に確認する**・**通す** のどれかで答えます。

ファイルの読み取り、検索、編集、シェルコマンドの前に動きます。秘密の値を会話（と、そのログや記録）に入りにくくするためのガードです。

- **秘密のファイルの読み取りは拒否します。** `.env`、`.env.local`、`*.pem`、`id_rsa`、`credentials.json`、`~/.ssh/`、`~/.aws/credentials`、`.npmrc`、`*.tfvars` など。Read ツールでも、Grep でも、シェル（`cat`、`head`、`less`、`grep`、`git show`、別の場所への `cp`、`curl` でのアップロード）でも同じです。
- **見本のファイルは読めます。** `.env.example`、`.env.sample`、`*.template`、`*.pub`。
- **中身を出さない確認は通ります。** `grep -q '^API_KEY=' .env && echo set` は、ファイルの内容を何も表示しないので通ります。読み取りを拒否するとき、この書き方を Claude に伝えます。（この形を案内するのは、シェルでの読み取りを拒否したときです。）
- **秘密のファイルへの書き込みは確認します。** シェルから既存のものを上書き・削除するときも確認します。まだ `.env` がないときの `cp .env.example .env` は通ります。
- **秘密のファイルがステージされる `git add .` は拒否します。** git 自身に問い合わせる（`git add --dry-run`）ので、あなたの `.gitignore` に正確に従います。`git add -f .env` も拒否します。
- **本物の鍵をコードに貼ろうとすると拒否します。** 編集内容に本物らしい鍵（AWS、GitHub、Stripe、Google、Anthropic、OpenAI、Slack、npm、SendGrid、Twilio、秘密鍵ブロック）が含まれていれば、その編集を止めます。`sk_live_xxxxxxxx` や `AKIAIOSFODNN7EXAMPLE` のような見本の値は見分けて通します。
- **秘密を表示するコマンドは確認します。** `env`、`printenv`、`echo $API_KEY`、`gh auth token`、`aws configure get aws_secret_access_key` など。

## 入れ方（1分ほど）

1. このフォルダを、プロジェクトの `.claude/hooks/guard-secrets/` に写します（`guard-secrets.mjs`・`lib.mjs`・`shell.mjs`・`guard.config.json` の4つ。確認を走らせるなら `tests/` も）。
2. `.claude/settings.json` に次を足します（フックがすでにあれば合わせてください）:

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

3. 確認を1回走らせます: `node .claude/hooks/guard-secrets/tests/run-tests.mjs`

Node.js 18 以上と、Claude Code v2.1.295 以上が要ります（設定の `onFailure` がこの版からです）。調整は `guard.config.json` の `secrets` で行います。

## 確認の数

`node tests/run-tests.mjs` は、使い捨てのプロジェクトの中で、Claude Code が送るのと同じ JSON をフックに渡し、答えを比べます。**135件: 拒否を期待 53・確認を期待 20・通すを期待 62**（通すの件は、ふつうの作業を止めないことの確認）。Linux・Node 22 で135件すべて通ります。

このうち4件は `git` を使います。`git` が無い環境では131件が走ります。テストのファイルには、このフォルダに無い2つのガード用の件も残っていますが、走る前に外しています。

この確認は、フックを書いたのと同じ者が書いたものです。作ったとおりに動くことは示しますが、実際の事故をどれだけ止めるかの数ではありません。

## 止まらない形

1〜4は、有料版に付いている手引きの「このパックにできないこと」から、このフックに当てはまるものを写したものです。5〜7は、このフック自身の限界です:

1. **サンドボックスではありません。** ガードは、実行前のコマンドの文面を読み、知っている形を止めます。プログラムが動き出した後に何をするかは見えません。中で削除を行うスクリプトファイル、ビルドの手順、Makefile のターゲット、パッケージのインストールスクリプトは調べません。本当の隔離が必要なら、コンテナ、仮想マシン、Claude Code 自身のサンドボックス機能を、このパックと併用してください。
2. **インタープリターの中のコードは、ほとんど見えません。** `python -c "import shutil; shutil.rmtree('/')"` は止まりません。ガードは Python を理解しないからです。ただし、こうしたワンライナーが秘密のファイルの名前を含んでいれば、秘密ガードが気づいて確認します。
3. **ふつうの名前のファイルにある秘密は見分けられません。** 秘密ガードは、ファイル名と、よく知られた鍵の形で判断します。`config.yml` の中のパスワードや、知らない形式の鍵は通ります。そうしたファイルは `secrets.extraPaths` に足してください。
4. **プロジェクト全体の検索は、あなたの `.gitignore` に頼っています。** Claude の検索ツールは、無視されているファイルを飛ばします。`.env` が無視されていなければ、プロジェクト全体の検索でその行が表示されることがあります。`.env` は `.gitignore` に入れておいてください（`git add` しようとすると、ガードが知らせます）。

5. **ファイル名は、書かれたとおりの形だけを見ます。** `cat .en*` のようなワイルドカード、変数に入れたパス、秘密のファイルへのシンボリックリンクは見分けられません。`~/.ssh` のようにフォルダだけを指した読み取りも対象外です。
6. **秘密のファイルを名前で渡されたプログラムは通します。** `node`、`python`、`npm`、`make`、`docker`、`source`、`ssh` のコマンドが `.env` を名指ししても通ります（`.env` を読み込むのがふつうの使い方だからです）。そのプログラムが何を表示するかは見ていません。
7. **`git add` の確認には穴があります。** 同じコマンドの中で `cd` した後、`git -C <dir> add .`、`git stage .`、`git commit -a` は確認しません。`git` 自体が失敗したときは通します。

サンドボックスではありません。`.env` は `.gitignore` に入れ、バックアップを取り、AIツールに不要な認証情報を渡さないでください。

## ライセンス

このリポジトリのほかの部分と同じく MIT です。

独立したプロジェクトです。Anthropic をはじめ、ここに名前の出てくるどの会社とも関係はなく、承認も受けていません。製品名は各社の商標です。

---

シェルコマンドの見張り・編集の見張り・自動化のフックまで入れた一式は、私が作って販売しています（19ドル）: [AI Coding Guardrails & Automation Pack](https://bachiko4.gumroad.com/l/ai-coding-guardrails)
