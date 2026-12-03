# 強制さん PROJECT_STATUS.md

更新日：2026-12-03

## 1. プロジェクト概要
「強制さん」：主催者が日時を一方的に決定・共有するジョーク版Webアプリ。予定調整機能は提供しない。参加者は参加／欠席を2択で回答でき、主催者は自分のイベントの回答状況を確認できる（Phase 4〜5）。欠席時のメッセージは相手が喜ぶ軽い内容に限定。

## 2. 開発体制
- PM：ChatGPT
- サポート：Muse
- 実装：Claude Code
- 最終判断・実機操作：ユーザー

## 3. 技術方針
- HTML / CSS / JavaScript（フレームワークなし、ビルドツールなし）
- GitHubでソース管理、GitHub Pagesで公開
- バックエンド：Firebase（Sparkプラン）を導入（Phase 3〜）
  - Cloud Firestore：イベントの保存（Phase 3）、出欠回答の保存（Phase 4）
  - Firebase Authentication：主催者ログイン（Googleアカウント、Popup方式）
  - Cloud Functionsは使用しない
- Firebase SDK：公式CDNのES Modules方式、バージョン固定（採用バージョンはPhase 3-C開始時に確認しPM承認）。npm・ビルドツールなし
- JS構成：`firebase-service.js`（Firebase処理）と `app.js`（画面制御、ES Modules化）に分離
- Firebase環境：開発用プロジェクト1つ。Firestoreロケーションは `asia-northeast1`（東京）。Emulatorなし。本番分離はPhase 6で検討
- Firebase SDKの読み込み失敗時もトップ・作成画面は表示可能。`app.js` から `firebase-service.js` を動的に読み込む方式を第一候補（Q7）
- 外部サービスはFirebaseに限定（外部CDNはFirebase公式CDNのみ）。その他の外部API・URL短縮・外部フォント・外部画像は使わない
- UnitPriceChecker／LOSE GAMEとは別構成

## 4. 現在のPhase
- 現在のPhase：Phase 3（Firebase導入・イベント保存・共有（イベントID方式））
- 状態：Phase 3-A（現状調査）完了。Phase 3-B（仕様書・管理資料の更新）正式完了（PM承認 2026-12-03）。Phase 3-C（実装）は未着手
- 次の作業：Phase 3-B成果物のコミット・push → Firebase Console設定 第1部（ユーザー、`Firebase設定手順書.md`） → Phase 3-C の G0（開始前の確認）
- 直前のPhase：Phase 2（イベント作成機能）正式完了（PM正式承認 2026-12-02）。コミットC（`bb7cdc2`）作成済み。コミットA・B・CはGitHubのorigin/mainへpush済み

## 5. 確定事項・合意済み方針
- アプリ名：強制さん（仮）
- 日程調整機能なし。主催者が開催日時を決定
- 参加者は共有URLからイベントを閲覧し、参加／欠席を2択で回答できる（Phase 4）
- 回答値：`attending`（表示「よろこんで！」）／`not_attending`（表示「我々は権力に屈しない！」）。表示文言は変更可能な作りにする
- 原則：回答を集めることは、参加を強制することではない。未回答者は参加・欠席のどちらにも計上しない。欠席者を責めない・不利益を与えない・回答を強制しない
- 主催者はFirebase Authenticationでログインし、自分のイベントの回答人数・回答一覧を本人のみ確認できる（Phase 5）
- メッセージは相手が喜ぶ内容に限定。自由入力なし、定型文のみ
- メッセージ（messageId 1〜6）と出欠回答（attending／not_attending）は別項目
- 発令前に安全確認3項目を必須
- 画面構成：Phase 3は既存5画面（トップ／作成／発令前確認／発令完了／閲覧）＋ログイン画面の6画面。主催者管理画面はPhase 5
- 共有URL：`<アプリのURL>#event=<eventId>`（Firestore自動生成ID）。hashchange対応、不正・空IDはFirestoreアクセス前に拒否。従来の `#data=`（Base64URL）方式は廃止
- ログイン：Googleアカウント（Popup方式、iOS Safari確認必須）。作成フォームはログイン前でも入力可。「発令する」時に未ログインならログイン要求、成功後は確認画面に戻し、自動発令しない
- Phase 3-B PM決定（Q1〜Q8、2026-12-03）：
  - Q1：ログイン中はGoogleの表示名のみ表示（メール・写真は表示しない。表示名がない場合は「Googleアカウントでログイン中」）
  - Q2：ログイン成功後に確認画面へ戻る際、安全確認3項目をリセット。入力内容は保持
  - Q3：閲覧画面以外ではhashを削除（`history.replaceState`）、閲覧画面では `#event=<eventId>` を設定
  - Q4：保存・読み込みのタイムアウト表示は30秒。新規保存はイベントIDを最初に確保し、タイムアウト後の状態確認・再試行でも同じIDを使って二重作成を防止（API構成はG2で提示）
  - Q5：ヘッダーにログインボタンを置かない。ログイン中は表示名とログアウトボタン
  - Q6：Firestoreロケーションは `asia-northeast1`（東京）
  - Q7：SDK読み込み失敗時もトップ・作成画面を表示。Firebase機能は利用不可として日本語エラー。動的読み込みを第一候補
  - Q8：`firestore.rules` をリポジトリ直下で管理し、Git上のファイルを正本とする。Consoleと一致させる
- Firestore：`events/{eventId}`。title／date／time／place／organizer／target／messageId／ownerUid／createdAt／updatedAt（サーバータイムスタンプ）／v（=1）
- アクセス制御はFirestore Security Rulesで行う
- 主催者名は任意入力（未入力可、30文字以内）。入力項目一覧・画面仕様・入力検証で統一
- 個人情報・機微情報・認証情報・秘密情報を入力しない注意を表示
- イベント・回答データはFirebaseに保存されることを利用者に明示する
- Phase 2のイベントデータ（currentEvent、7項目）はFirestoreの内容項目と一致。ownerUid・createdAt・updatedAt・vはfirebase-service.js側で付与（Phase 3-B決定）

## 6. メッセージ仕様
内部名称：「ご褒美メッセージ」。画面表示名称：未決定・保留（画面上は仮表記「【名称未定】」）。定型文のみ。ネコ写真・動画、スイーツ、軽い応援等、相手が喜ぶ内容に限定。

## 7. ハラスメント防止3項目
1. 相手が参加を断っても不利益を与えない。
2. 職場等の立場・権力関係を利用して参加を強要しない。
3. メッセージは相手を傷つけない軽い冗談である。
全項目チェック必須。法的免責を保証する仕組みではない。

## 8. 進捗
### 完了／整理済み
- 初期企画案作成・ユーザー承認
- HTML/CSS/JavaScript＋GitHub Pages構成承認
- メッセージ画面表示名称は保留
- ハラスメント防止3項目
- 5画面基本仕様
- 主催者名を任意入力に統一
- ユーザー承認によりPhase 1移行
- Phase 1：画面骨格作成・PMレビュー承認・iPhone実機確認・初回コミット／push（`952dcf9`）
- Phase 2：初期指示書受領、実装計画（改訂版）PM承認
- 方針変更（2026-12-02 PM決定）：出欠回答の追加、Firebase採用、イベントID方式、Phase 2〜6への再編
- コミットA：Phase 2初期指示書（`e8dcc88`、push済み）
- コミットB：基本仕様書0.4・PROJECT_STATUS（`df9c9fb`、push済み）
- Phase 2：実装・ブラウザ自動テスト（59/59合格）・iPhone実機確認（2026-12-02、12/12合格）・ソースコード確認（重大な問題なし）・PM正式承認（2026-12-02）
- コミットC：Phase 2実装（`bb7cdc2`、push済み）
- コミットA・B・CのGitHub（origin/main）へのpush（2026-12-03）
- コミットD：Phase 2リリース後のPROJECT_STATUS更新（`b6af581`、push済み）
- Phase 3-A：現状調査（2026-12-03、報告書はリポジトリ外 `kyosei-san-phase3a-survey-report.md`）
- Phase 3-B：PM承認済み13項目に基づく資料作成、PMレビュー後にQ1〜Q8の決定を反映（2026-12-03 PM正式承認）：基本仕様書 v0.5、`ClaudeCode_Phase3C実装指示書.md`、`Firebase設定手順書.md`、`Phase3テストチェックリスト.md`、本ファイル

### 残件
- Phase 3-B成果物（5ファイル）のコミット・push（PM承認済み）
- Phase 3-CのG2で提示する細部（実装指示書 §14「G2で確認する残りの細部」）：ログインせずに確認画面へ戻る場合の安全確認の扱い、閲覧画面でのhashの設定方法、Q4の状態確認・再試行のAPI構成、SDK読み込み失敗後の再試行方法
- Firebase Console設定 第1部（ユーザー、`Firebase設定手順書.md`）
- Phase 3-C：G0（開始前の確認）から開始。以降、実装・テストをG1〜G5の承認ゲートで進める
- メッセージ表示名称：保留。画面上は仮表記「【名称未定】」。data-label="message" で差し替え可能
- 要決定事項（基本仕様書 §16 参照）：Firebase SDKの採用バージョン（Phase 3-C開始時）、回答者名の扱い・回答者の識別・回答者のログイン要否（Phase 4）、App Check・追加の不正利用対策（Phase 4開始前）、本番用Firebaseプロジェクトの分離・プライバシー説明（Phase 6） など

## 9. 共有URL・データ方針
- 共有URLは `#event=<eventId>`。IDはFirestoreの自動生成ID。URLにイベント内容は入れない
- URLを知る人はイベント内容を閲覧できる。URL・イベントIDは認証情報ではなく、編集・管理権限を与えない。回答一覧は主催者本人のみ（Phase 5）
- Security Rules：個別 `get` は公開、`list` 禁止。作成はログイン済みかつ本人UID、更新は所有者のみ（ownerUid・createdAt変更不可）、削除不可。Rules側でもスキーマ検証。`.length` とRulesの文字数判定の整合性は実装時に検証
- Firebase以外の外部サービスへデータを送信しない
- Firebaseの設定値は公開前提（GitHubに含めてよい）。秘密鍵・サービスアカウント情報は含めない。安全性はSecurity Rulesで確保
- 不正利用対策：Google認証必須で未認証の作成を防止。App Checkは検討（完全な防止策ではない）、最終判断はPhase 4開始前
- 読み込んだデータの型・項目・長さ等を検証し、textContent等で安全に表示する

## 10. 編集・削除・期限
- Phase 2：画面内の編集（閲覧画面から作成画面へ戻り、入力値を復元）
- Phase 3：発令者本人がログイン中のみ、同じイベントID（同じURL）のまま編集。編集ボタンは本人のみ表示。Rulesでも本人以外の更新を拒否
- 削除・失効・有効期限：Phase 3では設けない（Rulesでも削除不可）。将来の変更はPM判断

## 11. Phase構成（2026-12-02 再編）
| Phase | 内容 | 状態 |
|---|---|---|
| Phase 0 | 企画・仕様確定 | 完了 |
| Phase 1 | 画面設計・GitHubリポジトリ・開発環境 | 完了 |
| Phase 2 | イベント作成機能（入力検証・画面間の反映・編集時の復元。Firebase接続なし） | 完了 |
| Phase 3 | Firebase導入・イベント保存・共有（イベントID方式） | 3-A完了、3-B完了、3-C未着手 |
| Phase 4 | 出欠回答機能 | 未着手 |
| Phase 5 | 主催者向け管理画面 | 未着手 |
| Phase 6 | 総合テスト・公開準備 | 未着手 |

## 12. Phase判定
- Phase 0：完了（ユーザー承認済み）。
- Phase 1：完了。
  - 作成ファイル：index.html、styles.css、app.js、README.md、.gitignore、assets/.gitkeep
  - 実装内容：5画面の静的骨格、画面切替、安全確認3項目に連動した発令ボタン制御、レスポンシブ対応
  - 確認結果：幅320px・375px・1280pxで表示確認済み（Claude Codeによるブラウザ確認済み）、コンソールエラーなし（Claude Codeによるブラウザ確認済み）、画面遷移確認済み（Claude Codeによるブラウザ確認済み）、HTML構造・JavaScript構文のPMレビュー確認済み
  - PMレビュー：画面骨格の成果物として承認、重大な仕様違反なし
  - iPhone実機確認：完了（2026-12-02、iPhone Safariで11項目確認、すべて問題なし）
  - 初回コミット・push：完了（`952dcf9`）
- Phase 2：完了（2026-12-02 PM正式承認）。
  - Phase 2ではFirebase SDK、Firebase関連の設定値・初期化コード・認証・データベース接続を一切追加しない。出欠回答に関する画面・項目・処理も追加しない。外部通信を発生させない。
  - 変更ファイル：app.js、index.html、styles.css、README.md、PROJECT_STATUS.md（基本仕様書.mdは変更なし）
  - 実装内容：入力取得・検証（必須・文字数・日付／時刻・messageId）、エラー表示（欄ごと＋概要、aria-invalid、最初のエラー欄へフォーカス）、イベントデータ（暫定モデル）のメモリ保持、確認・完了・閲覧画面への反映（任意項目未入力の行は非表示）、新規作成時のフォーム初期化、編集時のフォーム復元、確認画面へ移るたびの安全確認リセット
  - ブラウザ自動テスト（Claude Codeによるブラウザ確認済み）：59/59合格（入力検証、画面間の値の連携、6種類のメッセージ、データ構造、XSS文字列の無害表示、曜日表示）。幅320px・375px・1280pxで横はみ出しなし。コンソールエラーなし。通信はローカルの3ファイルのみ
  - iPhone実機確認：完了（2026-12-02、iPhone Safariで12項目確認、12/12合格）
  - ソースコード確認：重大な問題なし
  - PMレビュー：正式承認（2026-12-02）
  - コミットC：作成済み（`bb7cdc2`「Complete Phase 2 event creation (validation, screen reflection, edit restore)」）
  - push：完了（2026-12-03、コミットA・B・CをGitHubのorigin/mainへpush。`952dcf9..bb7cdc2`）。push後、mainとorigin/mainは同期済み、作業ツリーはclean
- Phase 3：進行中（3-A完了、3-B完了、3-C未着手）。
  - 3-A 現状調査：完了（2026-12-03）。報告書はリポジトリ外（`/Users/i_mak/kyosei-san-phase3a-survey-report.md`）
  - 3-B 仕様書・管理資料の更新：正式完了（PM承認 2026-12-03）。PM承認済み13項目を基本仕様書 v0.5 に反映。`ClaudeCode_Phase3C実装指示書.md`、`Firebase設定手順書.md`、`Phase3テストチェックリスト.md` を作成。アプリ本体（HTML・CSS・JS）は変更なし。Firebaseプロジェクトは未作成。PMレビューでの決定Q1〜Q8を5資料に反映（2026-12-03）。成果物5ファイルのコミット・pushはPM承認済み（本記録と同じコミットで実施）
  - 3-C 実装・テスト：未着手。Firebase Console設定 第1部の完了後、G0から開始
