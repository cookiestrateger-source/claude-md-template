# Request prompt: investigate the cause only

Paste this when you want the agent to find the cause of a problem before it changes anything. Fill in the `[ ]` placeholders.

```text
Please investigate the cause of the following problem. Don't change any code yet.
- Problem: [e.g. the list screen takes more than 5 seconds to load]
- What I know: [e.g. it started getting slow once there were more than about 100 entries]
Please report:
- The most likely cause (with the file and line numbers that support it)
- Other possible causes
- Up to 2 ways to fix it, with the effort and scope of impact for each
```

## 日本語：原因を調べるだけ

直す前に原因だけを調べさせたいときに貼ります。【 】を埋めてください。

```text
次の問題の原因を調べてください。コードはまだ変更しないでください。
・問題：【例：一覧画面の表示に5秒以上かかる】
・分かっていること：【例：データが100件を超えたあたりから遅くなった】
報告してほしいこと：
・原因として最も可能性が高いもの（根拠となるファイルと行も）
・他に考えられる原因
・直し方の案を2つまで。それぞれの手間と影響範囲
```
