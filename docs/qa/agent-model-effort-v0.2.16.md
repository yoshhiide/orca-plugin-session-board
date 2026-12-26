# Session Board v0.2.16 の Agent、モデル、推論レベルの表示

各行に使っているAIクライアント（Agent）を表示し、Bot ワーカーには Orca が起動時に記録したモデルと推論レベル（effort）も表示した。Orca 1.4.322 の CLI とプラグイン用の型定義（`orca plugin types`）で、各行の情報源を確認した。

| 行 | Agent | Model | Effort | 取得元 |
| --- | --- | --- | --- | --- |
| Bot ワーカー | 表示 | 表示（未指定は `default`） | 表示（未指定は `default`） | `orca orchestration worker-show --dispatch <id> --full` の `worker.startOptions` |
| Bot Item | 表示（所属BotのAgent） | 表示なし | 表示なし | `orca bot list` の `agent` |
| Orca チャット、Orca ターミナル | 表示 | 表示なし | 表示なし | `orca agent list` の `agent` |
| Agent セッションのないターミナル | 表示なし | 表示なし | 表示なし | なし |

プラグインAPI（`agents.list`、`agent.status.changed`、`agent.listSessions`）と CLI（`agent list`、`agent show`、`agent read`、`terminal show`、`bot list`）に、モデルと effort のフィールドはなかった。Bot の既定のモデルと effort は Bot の設定ファイルに入っている見込みだが、プラグインが直接読む範囲を広げるため読んでいない。

`worker-show` の起動記録では、指定のあったモデルと effort だけに値が入る。例として、`codex` で `gpt-6.2-sol` と `medium` が記録された Dispatch があった。指定のなかった項目は `null` で、エージェント自身の既定値が使われるため、パネルでは `default`（日本語では `既定`）と表示する。Orca が既存のターミナルを引き取った Dispatch では、要求した Agent が `null` でも確定値に Agent が入ることがあった。これは既定値の補完で、実際のエージェントの証拠にならないため、要求のなかった引き取りでは Agent を表示しない。

## 検証

`git archive` でコミットを空のディレクトリに展開し、配布されるファイルだけに対して `orca plugin validate`、`orca plugin inspect`、`orca plugin test`（42テスト）、`orca plugin check` を実行した。すべて成功した。このプラグインのパネルは HTML パネルのため、`plugin check` による描画確認の対象外だった。

パネルの表示は、配布物の `dist/panel.js` と `dist/panel.css` をローカルの HTTP で配信し、`window.orca` が架空の Board を返すページをヘッドレスの Google Chrome で読み込んで確認した。Bot ワーカー2件（指定ありと既定値）、Bot Item、Orca チャット、Orca ターミナル、Agent のないターミナルを並べた。Agent のないターミナルの行には何も表示されず、ほかの行には期待した文言が出た。

| 画像 | 確認した表示 |
| --- | --- |
| [一覧（英語）](agent-model-effort-v0.2.16-list-en.png) | 各行の3行目に `Agent codex · Model gpt-6.2-sol · Effort medium` などの文言。Agent のないターミナルの行には表示なし |
| [一覧（日本語・ダーク）](agent-model-effort-v0.2.16-list-ja-dark.png) | `エージェント opencode · モデル 既定 · 推論レベル 既定` などの日本語のラベル |
| [詳細（英語）](agent-model-effort-v0.2.16-detail-en.png) | 更新日時の下に Agent、Model、Effort |

実機の Orca CLI に対してプラグインと同じ取得処理を実行した。Bot Item は所属Botの Agent のみを表示し、Bot ワーカーは起動記録から Agent、モデル、effort を表示した。Bot ワーカー16件のうち1件は、Agent の指定なしで引き取ったターミナルのため表示がなかった。通常チャットは Agent のみだった。

このリポジトリには CI の設定がないため、PR #1 では上記のローカルでの検証を確認した。
